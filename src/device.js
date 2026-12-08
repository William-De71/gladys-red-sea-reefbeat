// -----------------------------------------------------------------------------
// The Gladys devices of the ReefBeat devices, and their states.
//
// One Gladys device per ReefBeat device (`<kind>:<hwid>`), with on every one:
//   - `mode`         its mode, as text (automatic, maintenance, off, feeding…);
//   - `maintenance`  a switch: on puts the device in maintenance mode, off
//                    hands it back to its program;
//   - `power`        a switch: off stops the device, on starts it again;
// and, by kind:
//   ATO   `volume_left` (ml), `days_left`, `today_volume` (ml), `today_fills`,
//         `total_fills`, `water_level` (text), `leak` (leak probe),
//         `temperature`, `auto_fill` (switch);
//   Dose  per head n: `head-<n>-container` (ml left in the container),
//         `head-<n>-days` (days of supplement left), `head-<n>-daily` (ml a
//         day), `head-<n>-today` (ml dosed today);
//   LED   `white` and `blue` (G1) or `intensity` (G2), `moon` (%), the
//         `temperature` of the lamp;
//   Mat   `remaining_length` (m), `days_left`, `roll_level` (text),
//         `auto_advance` (switch);
//   Run   per pump p: `pump-<p>-speed` (%), `pump-<p>-temperature`,
//         `pump-<p>-state` (text);
//   Wave  the common features only (its schedule lives in the cloud).
//
// The commands need "Allow commands": the switches stay writable either way
// (read_only never resynchronizes on a created device), onSetValue refuses
// them when it is off. The feature keys, categories, types, units and bounds
// are forever (test/structure.test.js).
// -----------------------------------------------------------------------------

import {
  DEVICE_FEATURE_CATEGORIES as CATEGORIES,
  DEVICE_FEATURE_TYPES as TYPES,
  DEVICE_FEATURE_UNITS as UNITS,
} from '@gladysassistant/integration-sdk';
import { t } from './i18n.js';

const FEATURE_KEYS = {
  MODE: 'mode',
  MAINTENANCE: 'maintenance',
  POWER: 'power',
  AUTO_FILL: 'auto_fill',
  AUTO_ADVANCE: 'auto_advance',
};
// Modes of the ReefBeat devices the integration names; another one is shown
// as the device says it.
const MODES = [
  'auto',
  'maintenance',
  'off',
  'feeding',
  'emergency',
  'manual',
  'timer',
  'setup',
  'empty',
  'end_of_roll',
];

const readOnly = { read_only: true, has_feedback: false };
const writable = { read_only: false, has_feedback: true };

const sensor = (category, type, unit, min, max) => ({
  category,
  type,
  ...(unit ? { unit } : {}),
  min,
  max,
  ...readOnly,
});
const text = () => ({
  category: CATEGORIES.TEXT,
  type: TYPES.TEXT.TEXT,
  min: 0,
  max: 0,
  ...readOnly,
});
const toggle = () => ({
  category: CATEGORIES.SWITCH,
  type: TYPES.SWITCH.BINARY,
  min: 0,
  max: 1,
  ...writable,
});
const milliliters = (max, integer = false) =>
  sensor(
    CATEGORIES.VOLUME_SENSOR,
    integer ? TYPES.VOLUME_SENSOR.INTEGER : TYPES.VOLUME_SENSOR.DECIMAL,
    UNITS.MILLILITER,
    0,
    max,
  );
const days = () => sensor(CATEGORIES.DURATION, TYPES.DURATION.INTEGER, UNITS.DAYS, 0, 3650);
const celsius = (category) =>
  sensor(
    category,
    TYPES.SENSOR.DECIMAL,
    UNITS.CELSIUS,
    -20,
    category === CATEGORIES.TEMPERATURE_SENSOR ? 60 : 120,
  );
const percent = (category, type) => sensor(category, type, UNITS.PERCENT, 0, 100);
const counter = (max) => sensor(CATEGORIES.COUNTER_SENSOR, TYPES.SENSOR.INTEGER, null, 0, max);

/**
 * @description The external ids of a device.
 * @param {object} gladys - The SDK client (externalIds).
 * @param {object} identity - `{ kind, id }`.
 * @returns {{device: string, feature: Function}} The ids.
 */
const idsOf = (gladys, identity) => gladys.externalIds(identity.kind, identity.id);

/**
 * @description The name of a device as Gladys shows it: model and the end of
 *   its hwid, the ReefBeat app name being a serial number.
 * @param {object} identity - The identity.
 * @returns {string} "ReefDose 4 a1b2".
 */
const deviceName = (identity) => `${identity.label} ${identity.id.slice(-4)}`.trim();

/**
 * @description The name of a mode in a language.
 * @param {string|null} mode - The mode of the device.
 * @param {string} language - The language.
 * @returns {string|null} The text, null when unknown.
 */
function modeText(mode, language) {
  if (!mode) return null;
  return MODES.includes(mode) ? t(`mode_${mode}`, language) : mode;
}

/**
 * @description The features of a device: spec, name and current value.
 * @param {object} entry - `{ identity, values }` (app.js).
 * @param {string} language - The language of the names.
 * @returns {Array<{key: string, name: string, spec: object, value: unknown}>} The features.
 */
function featuresOf(entry, language) {
  const { identity } = entry;
  const values = entry.values ?? {};
  const name = (key, extra = {}) => t(`feature_${key}`, language, extra);
  const list = [];
  const add = (key, spec, value, label = name(key)) =>
    list.push({ key, name: label.slice(0, 80), spec, value });
  const binary = (value) => (value === null || value === undefined ? null : value ? 1 : 0);
  const mode = values.mode ?? null;

  add(FEATURE_KEYS.MODE, text(), modeText(mode, language));
  add(FEATURE_KEYS.MAINTENANCE, toggle(), mode === null ? null : binary(mode === 'maintenance'));
  add(FEATURE_KEYS.POWER, toggle(), mode === null ? null : binary(mode !== 'off'));

  switch (identity.kind) {
    case 'ato':
      add('volume_left', milliliters(100000, true), values.volumeLeft);
      add('days_left', days(), values.daysLeft);
      add('today_volume', milliliters(100000, true), values.todayVolume);
      add('today_fills', counter(10000), values.todayFills);
      add('total_fills', counter(10000000), values.totalFills);
      add(
        'water_level',
        text(),
        values.waterLevel ? waterLevelText(values.waterLevel, language) : null,
      );
      add(
        'leak',
        sensor(CATEGORIES.LEAK_SENSOR, TYPES.SENSOR.BINARY, null, 0, 1),
        values.leak ?? null,
      );
      add('temperature', celsius(CATEGORIES.TEMPERATURE_SENSOR), values.temperature);
      add(FEATURE_KEYS.AUTO_FILL, toggle(), binary(values.autoFill));
      break;
    case 'dose':
      for (const head of values.heads ?? []) {
        const of = { head: head.head, supplement: head.supplement || '?' };
        add(
          `head-${head.head}-container`,
          milliliters(20000),
          head.container,
          name('head_container', of),
        );
        add(`head-${head.head}-days`, days(), head.remainingDays, name('head_days', of));
        add(`head-${head.head}-daily`, milliliters(2000), head.dailyDose, name('head_daily', of));
        add(`head-${head.head}-today`, milliliters(2000), head.dosedToday, name('head_today', of));
      }
      break;
    case 'led': {
      const brightness = () => percent(CATEGORIES.LIGHT, TYPES.LIGHT.BRIGHTNESS);
      if (values.g2) {
        add('intensity', brightness(), values.intensity);
      } else {
        add('white', brightness(), values.white);
        add('blue', brightness(), values.blue);
      }
      add('moon', brightness(), values.moon);
      add(
        'temperature',
        celsius(CATEGORIES.DEVICE_TEMPERATURE_SENSOR),
        values.temperature,
        name('lamp_temperature'),
      );
      break;
    }
    case 'mat':
      add(
        'remaining_length',
        sensor(CATEGORIES.DISTANCE_SENSOR, TYPES.SENSOR.DECIMAL, UNITS.M, 0, 200),
        values.remainingLength,
      );
      add('days_left', days(), values.daysLeft, name('roll_days_left'));
      add(
        'roll_level',
        text(),
        values.rollLevel ? rollLevelText(values.rollLevel, language) : null,
      );
      add(FEATURE_KEYS.AUTO_ADVANCE, toggle(), binary(values.autoAdvance));
      break;
    case 'run':
      for (const pump of values.pumps ?? []) {
        const of = {
          pump: pump.pump,
          name:
            pump.name ||
            t(
              ['return', 'skimmer'].includes(pump.type)
                ? `pump_type_${pump.type}`
                : 'pump_type_other',
              language,
            ),
        };
        add(
          `pump-${pump.pump}-speed`,
          percent(CATEGORIES.FAN, TYPES.FAN.PERCENT),
          pump.intensity,
          name('pump_speed', of),
        );
        add(
          `pump-${pump.pump}-temperature`,
          celsius(CATEGORIES.DEVICE_TEMPERATURE_SENSOR),
          pump.temperature,
          name('pump_temperature', of),
        );
        add(
          `pump-${pump.pump}-state`,
          text(),
          pump.state ? pumpStateText(pump.state, language) : null,
          name('pump_state', of),
        );
      }
      break;
    default:
      break;
  }
  return list;
}

/**
 * @description The water level of a ReefATO+, in words.
 * @param {string} level - desired_level_2, low, high…
 * @param {string} language - The language.
 * @returns {string} The text.
 */
function waterLevelText(level, language) {
  if (level.startsWith('desired')) return t('level_ok', language);
  if (level.startsWith('low')) return t('level_low', language);
  if (level.startsWith('high') || level.startsWith('above')) return t('level_high', language);
  return level;
}

/**
 * @description The roll level of a ReefMat, in words.
 * @param {string} level - full, half, low, empty…
 * @param {string} language - The language.
 * @returns {string} The text.
 */
function rollLevelText(level, language) {
  const known = ['full', 'high', 'half', 'medium', 'low', 'empty'];
  return known.includes(level) ? t(`roll_${level}`, language) : level;
}

/**
 * @description The state of a ReefRun pump, in words.
 * @param {string} state - operational, missing…
 * @param {string} language - The language.
 * @returns {string} The text.
 */
function pumpStateText(state, language) {
  const known = ['operational', 'missing', 'off', 'stalled'];
  return known.includes(state) ? t(`pump_state_${state}`, language) : state;
}

/**
 * @description The Gladys device of a ReefBeat device.
 * @param {object} gladys - The SDK client.
 * @param {object} entry - `{ identity, values }`.
 * @param {string} [language] - The language of the names.
 * @returns {object} The device.
 */
function buildDevice(gladys, entry, language = 'en') {
  const ids = idsOf(gladys, entry.identity);
  const { identity } = entry;
  return {
    name: deviceName(identity),
    external_id: ids.device,
    model: identity.model || identity.label,
    should_poll: false,
    params: [
      { name: 'REEFBEAT_ADDRESS', value: identity.address },
      { name: 'REEFBEAT_MODEL', value: identity.model || identity.label },
      { name: 'REEFBEAT_HWID', value: identity.hwid },
    ],
    features: featuresOf(entry, language).map(({ key, name, spec }) => ({
      name,
      external_id: ids.feature(key),
      selector: ids.feature(key),
      ...spec,
    })),
  };
}

/**
 * @description The Gladys devices of the devices read at least once.
 * @param {object} gladys - The SDK client.
 * @param {object[]} entries - The entries of supported kinds, with values.
 * @param {string} [language] - The language.
 * @returns {object[]} The devices.
 */
const buildDevices = (gladys, entries, language = 'en') =>
  entries
    .filter((entry) => entry.identity.kind && entry.values)
    .map((entry) => buildDevice(gladys, entry, language));

/**
 * @description The states of the devices (the values known).
 * @param {object} gladys - The SDK client.
 * @param {object[]} entries - The entries.
 * @param {string} [language] - The language of the texts.
 * @returns {Array<object>} The states: `{ device_feature_external_id, state }`
 *   for a number, `{ device_feature_external_id, text }` for a text.
 */
function buildStates(gladys, entries, language = 'en') {
  const states = [];
  for (const entry of entries) {
    if (!entry.identity.kind || !entry.values) continue;
    const ids = idsOf(gladys, entry.identity);
    for (const { key, spec, value } of featuresOf(entry, language)) {
      if (value === null || value === undefined) continue;
      if (spec.category === CATEGORIES.TEXT) {
        states.push({
          device_feature_external_id: ids.feature(key),
          text: String(value).slice(0, 255),
        });
      } else if (Number.isFinite(value)) {
        const bounded = Math.min(spec.max, Math.max(spec.min, value));
        const rounded =
          spec.type === TYPES.SENSOR.INTEGER || spec.type.endsWith('integer')
            ? Math.round(bounded)
            : Math.round(bounded * 100) / 100;
        states.push({ device_feature_external_id: ids.feature(key), state: rounded });
      }
    }
  }
  return states;
}

export {
  FEATURE_KEYS,
  MODES,
  idsOf,
  deviceName,
  modeText,
  featuresOf,
  buildDevice,
  buildDevices,
  buildStates,
};
