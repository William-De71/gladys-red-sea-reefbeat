// -----------------------------------------------------------------------------
// The Red Sea ReefBeat integration: every handler, registered on a Gladys
// client.
//
//   - finding the devices: the mediated SSDP scan of Gladys and the addresses
//     typed in the configuration, each address asked `/device-info`
//     (discovery.js); the devices found are kept in /data/state.json, a scan
//     runs again when one of them stops answering (it may have a new
//     address);
//   - readings: every device every `refresh_seconds` (30 s by default), by
//     the integration's own clock (should_poll stays false), all devices in
//     parallel and one request at a time per device; the ReefDose heads
//     (supplement, container) every 5 minutes;
//   - devices: one Gladys device per ReefBeat device (device.js); the states
//     of the created devices only, through publishChangedStates;
//   - scene triggers on the transitions between two readings (events.js),
//     never echoing a command Gladys just sent;
//   - commands (maintenance, off, automatic filling and advance, doses…) need
//     "Allow commands": off by default, an aquarium is alive.
//
// Transport: local (the devices of the network, plain HTTP). index.js only
// creates the SDK client; the tests drive this module with the fake Gladys of
// the SDK and made-up devices served on 127.0.0.1.
// -----------------------------------------------------------------------------

import { logger as sdkLogger } from '@gladysassistant/integration-sdk';
import {
  normalizeConfig,
  readLanguage,
  guessLanguage,
  resolveTimezone,
  INTERNAL_KEYS,
  AUTO_LANGUAGE,
} from './config.js';
import { createReefBeatClient } from './reefbeat-api.js';
import { parseIdentity, readDevice } from './reefbeat.js';
import { ssdpScan, probeHosts } from './discovery.js';
import { FEATURE_KEYS, idsOf, deviceName, modeText, buildDevices, buildStates } from './device.js';
import { TRIGGERS, SCENE_ACTIONS, LEAK_STATES, CONNECTION, DOSE, clip } from './events.js';
import { WIDGETS, WIDGET_ACTIONS, buildAquariumWidget, buildDoserWidget } from './widgets.js';
import { createState, DEFAULT_PATH } from './state.js';
import { t, all, isLanguage } from './i18n.js';

const ACTIONS = { TEST: 'test_connection' };
// The ReefDose heads (supplement, container volume) change slowly.
const SLOW_READ_MS = 5 * 60 * 1000;
// A device is asked who it is again this often (an address can change hands).
const IDENTITY_CHECK_MS = 10 * 60 * 1000;
// A scan runs at most this often on its own (devices lost, none found).
const AUTO_SCAN_MS = 10 * 60 * 1000;
// A silent device is "lost" after this long (and at least three readings).
const LOST_GRACE_MS = 90 * 1000;
// A change Gladys asked for is not announced back for this long.
const OWN_COMMAND_MS = 2 * 60 * 1000;
// After a command, read the device again this soon.
const AFTER_COMMAND_MS = 1500;
// requestWidgetRefresh: at most once every 10 s per widget.
const WIDGET_REFRESH_GAP_MS = 10 * 1000;
// publishChangedStates also re-sends an unchanged value this old.
const HEARTBEAT_MS = 30 * 60 * 1000;

const deviceOf = (featureId) => featureId.slice(0, featureId.lastIndexOf(':'));

/**
 * @description An error a user reads: refused because of the configuration.
 */
class ControlOffError extends Error {
  constructor() {
    super('Commands from Gladys are off ("Allow commands" in the configuration)');
    this.name = 'ControlOffError';
  }
}

/**
 * @description Register every handler of the integration on a Gladys client.
 * @param {object} gladys - A GladysIntegration (or the fake Gladys of the SDK).
 * @param {object} [options] - Options.
 * @param {Function} [options.createClient] - `(options) => client` (tests).
 * @param {string} [options.userAgent] - User-Agent of the requests.
 * @param {Function} [options.now] - `() => ms` (tests).
 * @param {Function} [options.sleep] - `(ms) => Promise` (tests).
 * @param {string|null} [options.statePath] - File of the state (null: memory).
 * @param {boolean} [options.clock] - Start the reading clock (false in tests).
 * @param {string} [options.timezone] - IANA timezone (language guess).
 * @param {object} [options.logger] - Logger.
 * @returns {object} Handles for the tests.
 */
function createApp(
  gladys,
  {
    createClient = createReefBeatClient,
    userAgent = 'gladys-red-sea-reefbeat',
    now = () => Date.now(),
    sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
    statePath = DEFAULT_PATH,
    clock = true,
    timezone = resolveTimezone(),
    logger = sdkLogger,
  } = {},
) {
  const state = createState({ path: statePath, logger });
  let config = normalizeConfig({});
  let language = null;
  // The devices, by id: { identity, values, slow, slowAt, readAt, checkedAt,
  // ok, error, failingSince, lostFired }.
  const entries = new Map();
  const clients = new Map();
  let lastScan = { at: -Infinity, error: null, hosts: 0 };
  let unsupported = new Map();
  let lastDiscovery = null;
  let lastStatus = null;
  let reading = null;
  let scanning = null;
  let timer = null;
  const ownChanges = new Map();
  const pending = new Set();
  const widgetRefreshedAt = new Map();

  const textLanguage = () =>
    config.language !== AUTO_LANGUAGE ? config.language : (language ?? guessLanguage(timezone));
  const createdIds = () => new Set((gladys.devices ?? []).map((device) => device.external_id));
  const supported = () => [...entries.values()].filter((entry) => entry.identity.kind);

  /**
   * @description Keep a promise for `idle()` (tests), and log its failure.
   * @param {Promise<unknown>} promise - The work.
   * @param {string} what - What it does.
   */
  function track(promise, what) {
    const tracked = Promise.resolve(promise)
      .catch((err) => logger.warn(`${what} failed: ${err?.message ?? err}`))
      .finally(() => pending.delete(tracked));
    pending.add(tracked);
  }

  /**
   * @description The client of an address (one per address).
   * @param {string} address - `host` or `host:port`.
   * @returns {object} The client.
   */
  function clientOf(address) {
    if (!clients.has(address)) clients.set(address, createClient({ address, userAgent }));
    return clients.get(address);
  }

  /**
   * @description Who answers at an address.
   * @param {string} address - The address.
   * @returns {Promise<object|null>} Its identity, null when it is not a
   *   ReefBeat device.
   */
  async function identify(address) {
    const info = await clientOf(address).deviceInfo();
    return parseIdentity(info, address);
  }

  /**
   * @description Add or update a device found.
   * @param {object} identity - Its identity.
   * @returns {boolean} A new device, or one that moved.
   */
  function register(identity) {
    if (!identity.kind) {
      unsupported.set(identity.id, identity);
      return false;
    }
    // Another device answered at this address before: it moved away.
    for (const [id, entry] of entries) {
      if (id !== identity.id && entry.identity.address === identity.address) {
        entry.identity = { ...entry.identity, address: '' };
      }
    }
    const entry = entries.get(identity.id);
    state.rememberDevice(identity);
    if (identity.address) clientOf(identity.address).setType?.(identity.type);
    if (!entry) {
      entries.set(identity.id, {
        identity,
        values: null,
        slow: null,
        slowAt: -Infinity,
        readAt: null,
        checkedAt: now(),
        ok: false,
        error: null,
        failingSince: null,
        lostFired: false,
      });
      logger.info(`Found ${identity.label} ${identity.id} at ${identity.address}`);
      return true;
    }
    entry.checkedAt = now();
    if (entry.identity.address !== identity.address) {
      logger.info(`${deviceName(identity)} moved to ${identity.address}`);
      entry.identity = identity;
      return true;
    }
    entry.identity = identity;
    return false;
  }

  // --- Publishing ---------------------------------------------------------------

  /** @description Offer the devices on the Discovery screen. */
  async function publishDiscovery({ force = false } = {}) {
    if (!gladys.connected) return;
    const devices = buildDevices(gladys, supported(), textLanguage());
    if (devices.length === 0 && !force) return;
    const signature = JSON.stringify(devices);
    if (!force && signature === lastDiscovery) return;
    try {
      await gladys.publishDiscoveredDevices(devices);
      lastDiscovery = signature;
    } catch (err) {
      logger.error('Unable to publish the discovered devices', err);
    }
  }

  /** @description Publish the changed states of the created devices. */
  async function publishStates() {
    if (!gladys.connected) return;
    const created = createdIds();
    const states = buildStates(gladys, supported(), textLanguage()).filter((s) =>
      created.has(deviceOf(s.device_feature_external_id)),
    );
    if (states.length === 0) return;
    try {
      await gladys.publishChangedStates(states, { heartbeat: HEARTBEAT_MS });
    } catch (err) {
      logger.error('Unable to publish the states', err);
    }
  }

  /** @description Ask Gladys to fetch the widgets again (10 s apart at least). */
  function refreshWidgets() {
    if (!gladys.connected) return;
    Object.values(WIDGETS).forEach((key) => {
      const last = widgetRefreshedAt.get(key) ?? -Infinity;
      if (now() - last < WIDGET_REFRESH_GAP_MS) return;
      widgetRefreshedAt.set(key, now());
      try {
        gladys.requestWidgetRefresh(key);
      } catch (err) {
        logger.warn(`Unable to refresh the widget ${key}: ${err.message}`);
      }
    });
  }

  /** @description Show the state in the Configuration screen. */
  async function reportStatus() {
    const list = supported();
    const answering = list.filter((entry) => entry.ok);
    let status;
    if (list.length === 0) {
      status = {
        connected: false,
        message: all(scanning ? 'statusScanning' : 'statusNone'),
      };
    } else if (answering.length === list.length) {
      status = {
        connected: true,
        message: all((lang) =>
          t('statusOk', lang, {
            count: list.length,
            devices: list
              .map((entry) => entry.identity.label)
              .join(', ')
              .slice(0, 120),
          }),
        ),
      };
    } else {
      const silent = list.filter((entry) => !entry.ok);
      status = {
        connected: answering.length > 0,
        message: all((lang) =>
          t('statusPartial', lang, {
            count: answering.length,
            total: list.length,
            silent: silent
              .map((entry) => deviceName(entry.identity))
              .join(', ')
              .slice(0, 120),
          }),
        ),
      };
    }
    const signature = JSON.stringify(status);
    if (!gladys.connected || signature === lastStatus) return;
    lastStatus = signature;
    try {
      await gladys.setConnectionStatus(status.connected, status.message);
    } catch (err) {
      lastStatus = null;
      logger.error('Unable to report the status', err);
    }
  }

  /**
   * @description Fire a scene event about a device; a refusal is logged.
   * @param {string} key - The trigger.
   * @param {object} entry - The device.
   * @param {object} data - Its data (the device added).
   */
  async function fire(key, entry, data = {}) {
    if (!gladys.connected) return;
    try {
      await gladys.publishSceneEvent(key, {
        device: idsOf(gladys, entry.identity).device,
        device_name: clip(deviceName(entry.identity), 100),
        ...data,
      });
    } catch (err) {
      logger.warn(`Scene event ${key} refused: ${err.message}`);
    }
  }

  // --- Commands Gladys sent (no echo) -------------------------------------------

  /** @param {string} id - The device. */
  function markOwn(id) {
    ownChanges.set(id, now() + OWN_COMMAND_MS);
  }

  /**
   * @description Whether a device was changed by Gladys a moment ago.
   * @param {string} id - The device.
   * @returns {boolean} Own.
   */
  function isOwn(id) {
    const until = ownChanges.get(id);
    if (until === undefined) return false;
    if (now() > until) {
      ownChanges.delete(id);
      return false;
    }
    return true;
  }

  // --- Transitions ----------------------------------------------------------------

  /**
   * @description The scene events between two readings of a device.
   * @param {object} entry - The device.
   * @param {object|null} before - The previous values.
   * @param {object} after - The new values.
   */
  async function compare(entry, before, after) {
    const id = entry.identity.id;
    if (before) {
      if (before.mode && after.mode && before.mode !== after.mode && !isOwn(id)) {
        await fire(TRIGGERS.MODE_CHANGED, entry, {
          mode: clip(after.mode, 40),
          previous_mode: clip(before.mode, 40),
          mode_label: clip(modeText(after.mode, textLanguage()), 60),
        });
      }
      if (
        entry.identity.kind === 'ato' &&
        (before.leak === 0 || before.leak === 1) &&
        (after.leak === 0 || after.leak === 1) &&
        before.leak !== after.leak
      ) {
        await fire(TRIGGERS.LEAK_CHANGED, entry, {
          state: after.leak === 1 ? LEAK_STATES.DETECTED : LEAK_STATES.CLEARED,
        });
      }
    }
    if (entry.identity.kind === 'dose') {
      for (const head of after.heads ?? []) {
        const key = `${id}:${head.head}`;
        if (head.remainingDays === null || head.state !== 'on') continue;
        if (head.remainingDays <= after.stockAlertDays) {
          if (state.lowAnnounced(key)) continue;
          state.setLowAnnounced(key, true);
          await fire(TRIGGERS.SUPPLEMENT_LOW, entry, {
            head: String(head.head),
            supplement: clip(head.supplement, 100),
            remaining_days: head.remainingDays,
            container_ml: head.container,
          });
        } else {
          state.setLowAnnounced(key, false);
        }
      }
    }
  }

  // --- Readings ---------------------------------------------------------------------

  /**
   * @description Read one device; a failure counts towards "lost".
   * @param {object} entry - The device.
   */
  async function readOne(entry) {
    if (!entry.identity.address) {
      entry.ok = false;
      entry.error = entry.error ?? 'address unknown';
      return;
    }
    const client = clientOf(entry.identity.address);
    try {
      if (now() - entry.checkedAt >= IDENTITY_CHECK_MS) {
        const identity = await identify(entry.identity.address);
        if (!identity || identity.id !== entry.identity.id) {
          if (identity) register(identity);
          throw new Error(`another device answers at ${entry.identity.address}`);
        }
        register(identity);
      }
      const slowDue = now() - entry.slowAt >= SLOW_READ_MS;
      const { values, slow } = await readDevice(client, entry.identity, {
        slow: slowDue ? null : entry.slow,
      });
      if (slowDue && slow) entry.slowAt = now();
      entry.slow = slow;
      const before = entry.values;
      const wasLost = entry.lostFired;
      entry.values = values;
      entry.readAt = now();
      entry.ok = true;
      entry.error = null;
      entry.failingSince = null;
      entry.lostFired = false;
      if (wasLost)
        await fire(TRIGGERS.CONNECTION_CHANGED, entry, { state: CONNECTION.BACK, error: '' });
      await compare(entry, before, values);
      return JSON.stringify(before) !== JSON.stringify(values);
    } catch (err) {
      const message = err?.message ?? String(err);
      if (entry.ok || entry.error !== message) {
        logger.warn(`Reading ${deviceName(entry.identity)} failed: ${message}`);
      }
      entry.ok = false;
      entry.error = message;
      entry.failingSince = entry.failingSince ?? now();
      const grace = Math.max(LOST_GRACE_MS, 3 * config.refreshMs);
      if (entry.values && !entry.lostFired && now() - entry.failingSince >= grace) {
        entry.lostFired = true;
        await fire(TRIGGERS.CONNECTION_CHANGED, entry, {
          state: CONNECTION.LOST,
          error: clip(message, 300),
        });
        return true;
      }
      return false;
    }
  }

  /**
   * @description Find the devices: SSDP scan, typed addresses.
   * @param {object} [options] - `{ ssdp }` (false: typed addresses only).
   * @returns {Promise<void>} Done.
   */
  function scan({ ssdp = true } = {}) {
    if (scanning) return scanning;
    scanning = (async () => {
      const known = new Set(supported().map((entry) => entry.identity.address));
      let hosts = [];
      if (ssdp) {
        lastScan = { at: now(), error: null, hosts: 0 };
        const result = await ssdpScan(gladys, { logger });
        lastScan = { at: now(), error: result.error, hosts: result.hosts.length };
        hosts = result.hosts;
      }
      const candidates = [...new Set([...config.addresses, ...hosts])].filter(
        (address) => ssdp || !known.has(address),
      );
      unsupported = new Map();
      const found = await probeHosts(candidates, identify);
      let changed = false;
      for (const identity of found) changed = register(identity) || changed;
      state.save();
      if (changed) {
        await read();
        await publishDiscovery();
      }
    })().finally(() => {
      scanning = null;
    });
    return scanning;
  }

  /**
   * @description Read every device (one reading at a time).
   * @returns {Promise<void>} Done.
   */
  function read() {
    if (reading) return reading;
    reading = (async () => {
      const list = supported();
      const results = await Promise.all(list.map((entry) => readOne(entry)));
      state.save();
      await publishDiscovery();
      await publishStates();
      if (results.some(Boolean)) refreshWidgets();
      await reportStatus();
      // Devices lost (a new address?) or none: scan again, now and then.
      const lost = list.some(
        (entry) => !entry.ok && now() - (entry.failingSince ?? now()) >= LOST_GRACE_MS,
      );
      if ((lost || list.length === 0) && now() - lastScan.at >= AUTO_SCAN_MS && !scanning) {
        track(scan(), 'Scan');
      }
    })().finally(() => {
      reading = null;
    });
    return reading;
  }

  /** @description Read again a moment after a command, to show its effect. */
  function readSoon() {
    track(
      sleep(AFTER_COMMAND_MS).then(() => read()),
      'Reading after a command',
    );
  }

  // --- Commands ---------------------------------------------------------------------

  /**
   * @description The device of an external id, when commands are allowed.
   * @param {string} externalId - Its Gladys external id.
   * @param {string|null} [kind] - The kind it must be.
   * @returns {{entry: object, client: object}} The device and its client.
   */
  function controlled(externalId, kind = null) {
    if (!config.allowControl) throw new ControlOffError();
    const entry = supported().find(
      (candidate) => idsOf(gladys, candidate.identity).device === String(externalId ?? ''),
    );
    if (!entry) throw new Error(`Unknown ReefBeat device: ${externalId}`);
    if (kind && entry.identity.kind !== kind) {
      throw new Error(`${deviceName(entry.identity)} is not a ${t(`kind_${kind}`, 'en')}`);
    }
    if (!entry.identity.address) throw new Error(`${deviceName(entry.identity)}: address unknown`);
    return { entry, client: clientOf(entry.identity.address) };
  }

  /**
   * @description Run a command on a device, then read it again.
   * @param {object} entry - The device.
   * @param {string} what - For the log.
   * @param {Function} command - `() => Promise`.
   */
  async function run(entry, what, command) {
    markOwn(entry.identity.id);
    logger.info(`${deviceName(entry.identity)}: ${what}`);
    await command();
    readSoon();
  }

  /**
   * @description A manual dose.
   * @param {string} externalId - The doser.
   * @param {unknown} headValue - 1 to 4.
   * @param {unknown} volumeValue - Milliliters.
   */
  async function manualDose(externalId, headValue, volumeValue) {
    const { entry, client } = controlled(externalId, 'dose');
    const head = Number(headValue);
    const volume = Math.round(Number(volumeValue) * 10) / 10;
    // Only a head that doses (set up, not paused) takes a manual dose.
    const heads = (entry.values?.heads ?? [])
      .filter((candidate) => candidate.state === 'on')
      .map((candidate) => candidate.head);
    if (!heads.includes(head))
      throw new Error(`No head ${headValue} on ${deviceName(entry.identity)}`);
    if (!Number.isFinite(volume) || volume < DOSE.MIN_ML || volume > DOSE.MAX_ML) {
      throw new Error(`Dose out of range (${DOSE.MIN_ML} to ${DOSE.MAX_ML} ml): ${volumeValue}`);
    }
    await run(entry, `manual dose of ${volume} ml on head ${head}`, () =>
      client.dose(head, volume),
    );
    return { head, volume };
  }

  // --- Scene actions ----------------------------------------------------------------

  gladys.onSceneAction(SCENE_ACTIONS.MANUAL_DOSE, async (fields = {}) => {
    await manualDose(fields.device, fields.head ?? 1, fields.volume);
  });
  gladys.onSceneAction(SCENE_ACTIONS.MAT_ADVANCE, async (fields = {}) => {
    const { entry, client } = controlled(fields.device, 'mat');
    await run(entry, 'advance', () => client.advance());
  });
  gladys.onSceneAction(SCENE_ACTIONS.ATO_RESUME, async (fields = {}) => {
    const { entry, client } = controlled(fields.device, 'ato');
    await run(entry, 'resume', () => client.resume());
  });
  gladys.onSceneAction(SCENE_ACTIONS.LED_RESUME, async (fields = {}) => {
    const { entry, client } = controlled(fields.device, 'led');
    await run(entry, 'back to its program', () => client.resumeProgram());
  });

  // --- Configuration button -----------------------------------------------------

  gladys.onAction(ACTIONS.TEST, async () => {
    await scan();
    await read();
    const list = supported();
    const lines = [];
    lines.push((lang) =>
      lastScan.error
        ? t(`testScan_${lastScan.error}`, lang)
        : t('testScan', lang, { hosts: lastScan.hosts }),
    );
    if (list.length === 0) lines.push((lang) => t('statusNone', lang));
    for (const entry of list) {
      lines.push((lang) =>
        t(entry.ok ? 'testDevice' : 'testDeviceSilent', lang, {
          name: deviceName(entry.identity),
          model: entry.identity.model || '?',
          address: entry.identity.address || '?',
          mode: modeText(entry.values?.mode ?? null, lang) ?? '?',
          error: clip(entry.error, 80),
        }),
      );
    }
    for (const identity of unsupported.values()) {
      lines.push((lang) =>
        t('testUnsupported', lang, {
          model: identity.model || identity.type,
          address: identity.address,
        }),
      );
    }
    lines.push((lang) =>
      t('testControl', lang, { state: t(config.allowControl ? 'allowed' : 'forbidden', lang) }),
    );
    return all((lang) =>
      lines
        .map((line) => line(lang))
        .join('\n')
        .slice(0, 1500),
    );
  });

  // --- Widgets ------------------------------------------------------------------

  /**
   * @description Remember the language of a widget request.
   * @param {string} lang - The language.
   */
  function rememberLanguage(lang) {
    if (!isLanguage(lang) || lang === language) return;
    const before = textLanguage();
    language = lang;
    gladys
      .setConfig({ [INTERNAL_KEYS.language]: lang })
      .catch((err) => logger.warn(`Unable to store the language: ${err.message}`));
    if (textLanguage() !== before) {
      track(publishDiscovery(), 'Discovery');
      track(publishStates(), 'States');
    }
  }

  const widgetEntries = () =>
    supported().map((entry) => ({
      ...entry,
      externalId: idsOf(gladys, entry.identity).device,
    }));

  gladys.onWidgetGet(WIDGETS.AQUARIUM, async ({ language: lang } = {}) => {
    rememberLanguage(lang);
    return buildAquariumWidget({
      entries: widgetEntries(),
      language: isLanguage(lang) ? lang : textLanguage(),
      now: now(),
    });
  });

  gladys.onWidgetGet(WIDGETS.DOSER, async ({ language: lang, settings } = {}) => {
    rememberLanguage(lang);
    return buildDoserWidget({
      entries: widgetEntries(),
      allowControl: config.allowControl,
      settings,
      language: isLanguage(lang) ? lang : textLanguage(),
    });
  });

  gladys.onWidgetAction(WIDGETS.DOSER, async (actionKey, params = {}, { values } = {}) => {
    if (actionKey !== WIDGET_ACTIONS.DOSE) throw new Error(`Unknown button ${actionKey}`);
    try {
      const { head, volume } = await manualDose(params.device, values?.head ?? 1, values?.volume);
      refreshWidgets();
      return all('toastDose', { head, volume });
    } catch (err) {
      logger.warn(`Widget action ${actionKey} failed: ${err.message}`);
      if (err instanceof ControlOffError) return all('toastControlOff');
      return all((lang) => t('toastFailed', lang, { error: err.message.slice(0, 120) }));
    }
  });

  // --- Devices and configuration --------------------------------------------------

  gladys.onSetValue(async (device, feature, value) => {
    const id = String(feature?.external_id ?? '');
    const key = id.slice(id.lastIndexOf(':') + 1);
    const on = Number(value) >= 1;
    switch (key) {
      case FEATURE_KEYS.MAINTENANCE: {
        const { entry, client } = controlled(device.external_id);
        await run(entry, `maintenance ${on ? 'on' : 'off'}`, () => client.setMaintenance(on));
        return;
      }
      case FEATURE_KEYS.POWER: {
        const { entry, client } = controlled(device.external_id);
        await run(entry, on ? 'on' : 'off', () => client.setPower(on));
        return;
      }
      case FEATURE_KEYS.AUTO_FILL: {
        const { entry, client } = controlled(device.external_id, 'ato');
        await run(entry, `automatic filling ${on ? 'on' : 'off'}`, () => client.setAutoFill(on));
        return;
      }
      case FEATURE_KEYS.AUTO_ADVANCE: {
        const { entry, client } = controlled(device.external_id, 'mat');
        await run(entry, `automatic advance ${on ? 'on' : 'off'}`, () => client.setAutoAdvance(on));
        return;
      }
      default:
        throw new Error(`Read-only feature: ${id}`);
    }
  });

  gladys.onScanRequest(async () => {
    await scan();
    await read();
    await publishDiscovery({ force: true });
  });

  gladys.onDeviceCreated(async () => {
    // States sent before the device existed were dropped by Gladys;
    // publishChangedStates forgot them: publish them again.
    await publishStates();
    refreshWidgets();
  });

  gladys.onDeviceUpdated(async () => {
    await publishStates();
  });

  /** @description (Re)start the reading clock at the configured period. */
  function startClock() {
    if (!clock) return;
    if (timer !== null) clearInterval(timer);
    timer = setInterval(() => track(read(), 'Reading'), config.refreshMs);
    timer.unref?.();
  }

  /**
   * @description Apply a configuration (start-up and changes).
   * @param {object} raw - The raw configuration.
   * @param {boolean} startup - At start-up.
   */
  async function applyConfig(raw, startup) {
    const previous = { ...config, language: textLanguage() };
    config = normalizeConfig(raw);
    language = readLanguage(raw, language);
    if (startup) {
      for (const identity of state.devices()) register(identity);
    }
    if (startup || previous.refreshMs !== config.refreshMs) startClock();
    const newAddresses = config.addresses.filter(
      (address) => !previous.addresses.includes(address),
    );
    if (startup) {
      await read();
      track(scan(), 'Scan');
    } else if (newAddresses.length > 0) {
      await scan({ ssdp: false });
    }
    if (textLanguage() !== previous.language) {
      await publishDiscovery({ force: true });
      await publishStates();
    }
    await reportStatus();
    refreshWidgets();
  }

  gladys.onConfigUpdated(async (raw) => {
    await applyConfig(raw, false);
  });

  gladys.on('connected', async () => {
    lastStatus = null;
    lastDiscovery = null;
    await applyConfig(gladys.config ?? {}, true);
  });

  const stop = () => {
    if (timer !== null) {
      clearInterval(timer);
      timer = null;
    }
  };

  gladys.handleShutdown(async (signal) => {
    logger.info(`Received ${signal} -> graceful shutdown`);
    stop();
    state.save();
  });

  return {
    read,
    scan,
    stop,
    state,
    entries: () => supported(),
    idle: async () => {
      while (pending.size > 0 || reading || scanning) {
        await Promise.all([...pending, reading, scanning]);
      }
    },
  };
}

export {
  ACTIONS,
  SLOW_READ_MS,
  IDENTITY_CHECK_MS,
  AUTO_SCAN_MS,
  LOST_GRACE_MS,
  OWN_COMMAND_MS,
  AFTER_COMMAND_MS,
  TRIGGERS,
  createApp,
};
