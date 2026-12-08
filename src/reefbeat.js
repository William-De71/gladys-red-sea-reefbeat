// -----------------------------------------------------------------------------
// The model of the ReefBeat devices: what each kind is, what is read from it
// and the snapshot the rest of the integration works on.
//
// The kind comes from `hw_type` of /device-info:
//   reef-ato     ReefATO+ (top-off: reservoir, fills, leak probe, temperature)
//   reef-dosing  ReefDose 2 / 4 (one head per supplement)
//   reef-lights  ReefLED (G1: 50, 90, 160 drive white and blue; G2: 60, 115,
//                170 drive an intensity and a color temperature)
//   reef-mat     ReefMat (fleece roll filter)
//   reef-run     ReefRun (return pump and skimmer controller, 2 pumps)
//   reef-wave    ReefWave (wave pump; its schedule lives in the cloud)
// ReefControl and ReefPower are not supported yet: they answer, the scan
// lists them in "Test the connection", no device is offered.
//
// A snapshot keeps raw numbers: null when the device does not say. The values
// are the ones the ReefBeat app shows: milliliters, days, meters, percent,
// degrees Celsius.
// -----------------------------------------------------------------------------

const KINDS = {
  'reef-ato': 'ato',
  'reef-dosing': 'dose',
  'reef-lights': 'led',
  'reef-mat': 'mat',
  'reef-run': 'run',
  'reef-wave': 'wave',
};
const KIND_LABELS = {
  ato: 'ReefATO+',
  dose: 'ReefDose',
  led: 'ReefLED',
  mat: 'ReefMat',
  run: 'ReefRun',
  wave: 'ReefWave',
};
const G2_LEDS = ['RSLED60', 'RSLED115', 'RSLED170'];

const isObject = (value) => Boolean(value) && typeof value === 'object' && !Array.isArray(value);
const num = (value) =>
  typeof value === 'number' && Number.isFinite(value)
    ? value
    : typeof value === 'string' && value.trim() !== '' && Number.isFinite(Number(value))
      ? Number(value)
      : null;
const str = (value) => (typeof value === 'string' && value.trim() ? value.trim() : null);
const bool = (value) => (typeof value === 'boolean' ? value : null);

/**
 * @description The stable id of a device: its hwid, lower case.
 * @param {string} hwid - The hwid of /device-info.
 * @returns {string} `[a-z0-9._-]` only.
 */
const deviceId = (hwid) =>
  String(hwid ?? '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._-]/g, '-');

/**
 * @description The commercial name of a model.
 * @param {string} kind - ato, dose…
 * @param {string} model - hw_model (RSDOSE4, RSLED160…).
 * @returns {string} ReefDose 4, ReefLED 160…
 */
function modelLabel(kind, model) {
  const label = KIND_LABELS[kind] ?? 'ReefBeat';
  const digits = /(\d+)/.exec(String(model ?? ''))?.[1];
  if (kind === 'ato' || kind === 'mat' || kind === 'run') return label;
  return digits ? `${label} ${digits}` : label;
}

/**
 * @description The identity of a device from /device-info.
 * @param {object} info - The raw /device-info.
 * @param {string} address - Where it answered.
 * @returns {object|null} `{ id, hwid, kind, model, label, name, address }`,
 *   null without a hwid; kind null for a ReefBeat device not supported.
 */
function parseIdentity(info, address) {
  if (!isObject(info)) return null;
  const id = deviceId(info.hwid);
  if (!id) return null;
  const kind = KINDS[String(info.hw_type ?? '')] ?? null;
  const model = str(info.hw_model) ?? '';
  return {
    id,
    hwid: String(info.hwid),
    kind,
    type: String(info.hw_type ?? ''),
    model,
    label: modelLabel(kind, model),
    name: str(info.name) ?? '',
    address,
  };
}

/**
 * @description Whether a ReefLED drives an intensity (G2) rather than white
 *   and blue levels (G1).
 * @param {string} model - hw_model.
 * @param {object} [manual] - The `manual` levels of its dashboard.
 * @returns {boolean} G2.
 */
const isG2 = (model, manual) =>
  G2_LEDS.includes(String(model).toUpperCase()) ||
  (isObject(manual) && num(manual.intensity) !== null && num(manual.white) === null);

/**
 * @description A ReefATO+.
 * @param {object} dashboard - /dashboard.
 * @param {object|null} configuration - /configuration.
 * @returns {object} The values.
 */
function parseAto(dashboard, configuration) {
  const sensor = isObject(dashboard.ato_sensor) ? dashboard.ato_sensor : {};
  const leak = isObject(dashboard.leak_sensor) ? dashboard.leak_sensor : {};
  const leakWatched = leak.enabled !== false && leak.connected !== false && str(leak.status);
  const temperatureOk =
    sensor.is_temp_enabled !== false &&
    (sensor.temperature_probe_status === undefined ||
      sensor.temperature_probe_status === 'connected');
  return {
    mode: str(dashboard.mode),
    volumeLeft: num(dashboard.volume_left),
    daysLeft: num(dashboard.days_till_empty),
    todayVolume: num(dashboard.today_volume_usage),
    todayFills: num(dashboard.today_fills),
    totalFills: num(dashboard.total_fills),
    waterLevel: str(dashboard.water_level),
    leak: leakWatched ? (leak.status === 'dry' ? 0 : 1) : null,
    temperature: temperatureOk ? num(sensor.current_read) : null,
    autoFill: bool(configuration?.auto_fill),
  };
}

/**
 * @description A ReefDose.
 * @param {object} dashboard - /dashboard.
 * @param {object} mode - /mode.
 * @param {Map<number, object>} heads - /head/<n>/settings by head.
 * @param {object|null} settings - /device-settings.
 * @returns {object} The values.
 */
function parseDose(dashboard, mode, heads, settings) {
  const rawHeads = isObject(dashboard.heads) ? dashboard.heads : {};
  const list = Object.keys(rawHeads)
    .map(Number)
    .filter((head) => Number.isInteger(head) && head >= 1 && head <= 4)
    .sort((a, b) => a - b)
    .map((head) => {
      const raw = isObject(rawHeads[head]) ? rawHeads[head] : {};
      const settingsOf = heads.get(head) ?? {};
      const supplement = isObject(settingsOf.supplement) ? settingsOf.supplement : {};
      const auto = num(raw.auto_dosed_today);
      const manual = num(raw.manual_dosed_today);
      return {
        head,
        state: str(raw.state),
        supplement: str(raw.supplement) ?? str(supplement.name) ?? '',
        shortName: str(supplement.short_name) ?? '',
        dailyDose: num(raw.daily_dose),
        dosedToday: auto === null && manual === null ? null : (auto ?? 0) + (manual ?? 0),
        remainingDays: num(raw.remaining_days),
        stockLevel: str(raw.stock_level),
        container: num(settingsOf.container_volume),
      };
    });
  return {
    mode: str(mode?.mode),
    heads: list,
    stockAlertDays: num(settings?.stock_alert_days) ?? 2,
  };
}

/**
 * @description A ReefLED.
 * @param {object} dashboard - /dashboard.
 * @param {string} model - hw_model.
 * @returns {object} The values.
 */
function parseLed(dashboard, model) {
  const manual = isObject(dashboard.manual) ? dashboard.manual : {};
  const acclimation = isObject(dashboard.acclimation) ? dashboard.acclimation : {};
  const moonPhase = isObject(dashboard.moon_phase) ? dashboard.moon_phase : {};
  return {
    mode: str(dashboard.mode),
    g2: isG2(model, manual),
    white: num(manual.white),
    blue: num(manual.blue),
    intensity: num(manual.intensity),
    moon: num(manual.moon),
    temperature: num(manual.temperature),
    program: str(dashboard.current_program?.name),
    acclimation: acclimation.enabled === true ? num(acclimation.remaining_days) : null,
    moonPhase: moonPhase.enabled === true ? str(moonPhase.name) : null,
  };
}

/**
 * @description A ReefMat.
 * @param {object} dashboard - /dashboard.
 * @returns {object} The values.
 */
function parseMat(dashboard) {
  return {
    mode: str(dashboard.mode),
    remainingLength: num(dashboard.remaining_length),
    daysLeft: num(dashboard.days_till_end_of_roll),
    rollLevel: str(dashboard.roll_level),
    autoAdvance: bool(dashboard.auto_advance),
    uncleanSensor: bool(dashboard.unclean_sensor),
  };
}

/**
 * @description A ReefRun.
 * @param {object} dashboard - /dashboard.
 * @returns {object} The values.
 */
function parseRun(dashboard) {
  const pumps = [1, 2]
    .filter((pump) => isObject(dashboard[`pump_${pump}`]))
    .map((pump) => {
      const raw = dashboard[`pump_${pump}`];
      return {
        pump,
        name: str(raw.name) ?? '',
        type: str(raw.type) ?? '',
        intensity: num(raw.intensity),
        state: raw.missing_pump === true ? 'missing' : str(raw.state),
        temperature: num(raw.temperature),
      };
    });
  return { mode: str(dashboard.mode), pumps };
}

/**
 * @description A ReefWave.
 * @param {object} mode - /mode.
 * @returns {object} The values.
 */
const parseWave = (mode) => ({ mode: str(mode?.mode) });

/**
 * @description Read a device: the requests of its kind, then the snapshot.
 * @param {object} client - Its client (reefbeat-api.js).
 * @param {object} identity - Its identity (parseIdentity).
 * @param {object} [options] - Options.
 * @param {object|null} [options.slow] - The slow readings kept (ReefDose heads
 *   and settings), read again when null.
 * @returns {Promise<{values: object, slow: object|null}>} The values, and the
 *   slow readings to keep.
 */
async function readDevice(client, identity, { slow = null } = {}) {
  const object = (value) => (isObject(value) ? value : {});
  switch (identity.kind) {
    case 'ato': {
      const dashboard = object(await client.dashboard());
      const configuration = await client.configuration().catch(() => null);
      return { values: parseAto(dashboard, configuration), slow: null };
    }
    case 'dose': {
      const dashboard = object(await client.dashboard());
      const mode = await client.mode().catch(() => null);
      let kept = slow;
      if (!kept) {
        const heads = new Map();
        for (const key of Object.keys(object(dashboard.heads))) {
          const head = Number(key);
          if (!Number.isInteger(head) || head < 1 || head > 4) continue;
          const settings = await client.headSettings(head).catch(() => null);
          if (isObject(settings)) heads.set(head, settings);
        }
        const settings = await client.deviceSettings().catch(() => null);
        kept = { heads, settings };
      }
      return { values: parseDose(dashboard, mode, kept.heads, kept.settings), slow: kept };
    }
    case 'led':
      return { values: parseLed(object(await client.dashboard()), identity.model), slow: null };
    case 'mat':
      return { values: parseMat(object(await client.dashboard())), slow: null };
    case 'run':
      return { values: parseRun(object(await client.dashboard())), slow: null };
    case 'wave':
      return { values: parseWave(object(await client.mode())), slow: null };
    default:
      return { values: { mode: null }, slow: null };
  }
}

export {
  KINDS,
  KIND_LABELS,
  G2_LEDS,
  deviceId,
  modelLabel,
  parseIdentity,
  isG2,
  parseAto,
  parseDose,
  parseLed,
  parseMat,
  parseRun,
  parseWave,
  readDevice,
};
