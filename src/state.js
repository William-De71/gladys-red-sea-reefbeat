// -----------------------------------------------------------------------------
// What the integration remembers across restarts, in /data/state.json (mode
// 0600, the only writable place of the container):
//   - `devices`: the ReefBeat devices found, by id (hwid): their identity and
//     last address, so a restart reads them at once, before any scan, and a
//     device whose address changed (DHCP) is found again by the next scan;
//   - `lowAnnounced`: the ReefDose heads whose low supplement was announced
//     (`<id>:<head>`), so a restart does not announce it again; a head leaves
//     the list once refilled.
// A missing or unreadable file is an empty state.
// -----------------------------------------------------------------------------

import { readFileSync, writeFileSync, renameSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

const DEFAULT_PATH = '/data/state.json';
const MAX_DEVICES = 64;

const isObject = (value) => Boolean(value) && typeof value === 'object' && !Array.isArray(value);
const IDENTITY_KEYS = ['id', 'hwid', 'kind', 'type', 'model', 'label', 'name', 'address'];

/**
 * @description An identity read back from the file.
 * @param {unknown} value - The stored value.
 * @returns {object|null} The identity, null when unusable.
 */
function cleanIdentity(value) {
  if (!isObject(value) || typeof value.id !== 'string' || typeof value.address !== 'string') {
    return null;
  }
  const identity = {};
  for (const key of IDENTITY_KEYS) {
    identity[key] = value[key] === null ? null : String(value[key] ?? '');
  }
  identity.kind = value.kind ? String(value.kind) : null;
  return identity;
}

/**
 * @description Create the store.
 * @param {object} [options] - Options.
 * @param {string|null} [options.path] - The file (null: memory only, tests).
 * @param {object} [options.logger] - Logger.
 * @returns {object} The store.
 */
function createState({ path = DEFAULT_PATH, logger = null } = {}) {
  let devices = new Map();
  let lowAnnounced = new Set();
  let dirty = false;

  if (path) {
    try {
      const parsed = JSON.parse(readFileSync(path, 'utf8'));
      for (const value of Object.values(isObject(parsed?.devices) ? parsed.devices : {})) {
        const identity = cleanIdentity(value);
        if (identity) devices.set(identity.id, identity);
      }
      lowAnnounced = new Set(
        (Array.isArray(parsed?.lowAnnounced) ? parsed.lowAnnounced : []).filter(
          (key) => typeof key === 'string',
        ),
      );
    } catch (err) {
      if (err.code !== 'ENOENT') logger?.warn(`Unreadable ${path}, starting afresh`);
    }
  }

  return {
    /** @returns {object[]} The devices known. */
    devices: () => [...devices.values()].map((identity) => ({ ...identity })),
    /** @param {object} identity - A device found (replaces the one with its id). */
    rememberDevice(identity) {
      const clean = cleanIdentity(identity);
      if (!clean) return;
      if (JSON.stringify(devices.get(clean.id)) === JSON.stringify(clean)) return;
      devices.set(clean.id, clean);
      while (devices.size > MAX_DEVICES) devices.delete(devices.keys().next().value);
      dirty = true;
    },
    /** @param {string} key - `<id>:<head>`. @returns {boolean} Announced. */
    lowAnnounced: (key) => lowAnnounced.has(key),
    /**
     * @param {string} key - `<id>:<head>`.
     * @param {boolean} announced - Announced or refilled.
     */
    setLowAnnounced(key, announced) {
      if (announced === lowAnnounced.has(key)) return;
      if (announced) lowAnnounced.add(key);
      else lowAnnounced.delete(key);
      dirty = true;
    },
    /** @description Write the file when something changed (atomically). */
    save() {
      if (!dirty || !path) return;
      try {
        mkdirSync(dirname(path), { recursive: true });
        const temporary = `${path}.tmp`;
        writeFileSync(
          temporary,
          JSON.stringify({ devices: Object.fromEntries(devices), lowAnnounced: [...lowAnnounced] }),
          { mode: 0o600 },
        );
        renameSync(temporary, path);
        dirty = false;
      } catch (err) {
        logger?.warn(`Unable to write ${path}: ${err.message}`);
      }
    },
  };
}

export { DEFAULT_PATH, MAX_DEVICES, createState };
