// -----------------------------------------------------------------------------
// The HTTP client of one Red Sea ReefBeat device, on its local web server
// (plain HTTP, port 80, no login): ReefATO+, ReefDose 2 / 4, ReefLED, ReefMat,
// ReefRun and ReefWave all answer the same way, an ESP32 serving JSON.
//
// Readings (GET):
//   - `/device-info`            hwid (the stable id), hw_model, hw_type, name;
//   - `/dashboard`              the live state (not on a ReefWave);
//   - `/mode`                   `{ mode }` (auto, maintenance, off…);
//   - `/configuration`          settings of a ReefATO+ and a ReefMat;
//   - `/head/<n>/settings`      a ReefDose head (supplement, container volume);
//   - `/device-settings`        a ReefDose (stock alert days).
//
// Commands (the paths the ReefBeat app uses on the local network):
//   - maintenance: `POST /maintenance`, back with `DELETE /maintenance`;
//   - off: `POST /off`, back on with `DELETE /off`;
//   - ReefLED back to its program: `POST /mode` `{ "mode": "auto" }`;
//   - ReefATO+: `PUT /configuration` `{ auto_fill }` (the firmware takes a
//     partial configuration), `POST /resume` (clears the empty reservoir);
//   - ReefDose: `POST /head/<n>/manual`
//     `{ "manual_dose_scheduled": true, "volume": <ml> }`;
//   - ReefMat: `POST /advance`, `PUT /configuration` (the whole configuration,
//     read again just before, with `auto_advance` changed).
//
// Some ReefWave firmwares answer 503 to a write they did apply: a 503 to a
// write of a ReefWave counts as done. The facts come from the open source
// Home Assistant integration Elwinmage/ha-reefbeat-component (MIT) and the
// answers of real devices it publishes as test fixtures; no code is copied.
// The devices are small: one request at a time per device.
// -----------------------------------------------------------------------------

const DEFAULT_TIMEOUT_MS = 8000;

/**
 * @description An error of a device, with a code the app understands.
 */
class ReefBeatError extends Error {
  /**
   * @param {string} message - The message.
   * @param {string} code - unreachable, http, invalid, not_reefbeat.
   * @param {object} [extra] - status.
   */
  constructor(message, code, extra = {}) {
    super(message);
    this.name = 'ReefBeatError';
    this.code = code;
    Object.assign(this, extra);
  }
}

const IPV4 = /^\d{1,3}(\.\d{1,3}){3}$/;
const HOSTNAME = /^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?(\.[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?)*$/;

/**
 * @description The address typed: trimmed, without scheme nor path, port kept.
 * @param {unknown} value - The raw value.
 * @returns {string} `host` or `host:port`, '' when invalid.
 * @example
 * cleanAddress('http://192.168.1.40/'); // -> '192.168.1.40'
 */
function cleanAddress(value) {
  const bare = String(value ?? '')
    .trim()
    .replace(/^[a-z]+:\/\//i, '')
    .replace(/\/.*$/, '')
    .toLowerCase();
  const [host, port, extra] = bare.split(':');
  if (extra !== undefined || !host) return '';
  if (port !== undefined && !(/^\d{1,5}$/.test(port) && Number(port) > 0 && Number(port) < 65536))
    return '';
  // Dotted digits are an IPv4 address, never a name.
  if (/^[\d.]+$/.test(host)) {
    const ipv4 = IPV4.test(host) && host.split('.').every((octet) => Number(octet) <= 255);
    return ipv4 ? bare : '';
  }
  if (!HOSTNAME.test(host)) return '';
  return bare;
}

/**
 * @description The addresses typed in the configuration.
 * @param {unknown} value - `192.168.1.40, 192.168.1.41`.
 * @returns {string[]} Valid addresses, deduplicated, in order.
 */
function parseAddresses(value) {
  return [
    ...new Set(
      String(value ?? '')
        .split(/[\s,;]+/)
        .map(cleanAddress)
        .filter(Boolean),
    ),
  ];
}

/**
 * @description Create the client of one device.
 * @param {object} options - Options.
 * @param {string} options.address - `host` or `host:port`.
 * @param {string} [options.userAgent] - User-Agent header.
 * @param {number} [options.timeoutMs] - Timeout of a request.
 * @param {Function} [options.fetch] - fetch (tests).
 * @returns {object} The client.
 */
function createReefBeatClient({
  address,
  userAgent = 'gladys-red-sea-reefbeat',
  timeoutMs = DEFAULT_TIMEOUT_MS,
  fetch: fetchImpl = globalThis.fetch,
}) {
  const base = `http://${address}`;
  let queue = Promise.resolve();
  let hwType = null;

  /**
   * @description One request, after the previous one (the ESP32 is small).
   * @param {string} method - GET, POST, PUT, DELETE.
   * @param {string} path - The path.
   * @param {unknown} [body] - JSON body (undefined: none).
   * @returns {Promise<unknown>} The parsed answer (null when empty).
   */
  function request(method, path, body) {
    const run = async () => {
      let response;
      try {
        response = await fetchImpl(`${base}${path}`, {
          method,
          headers: {
            accept: 'application/json',
            'user-agent': userAgent,
            ...(body !== undefined ? { 'content-type': 'application/json' } : {}),
          },
          ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
          signal: AbortSignal.timeout(timeoutMs),
        });
      } catch (err) {
        const reason =
          err?.name === 'TimeoutError' ? 'no answer' : (err?.cause?.code ?? err?.message);
        throw new ReefBeatError(`${address}: ${reason}`, 'unreachable');
      }
      const text = await response.text().catch(() => '');
      const waveQuirk = response.status === 503 && method !== 'GET' && hwType === 'reef-wave';
      if (!response.ok && !waveQuirk) {
        throw new ReefBeatError(`${address}${path}: HTTP ${response.status}`, 'http', {
          status: response.status,
        });
      }
      if (!text.trim()) return null;
      try {
        return JSON.parse(text);
      } catch {
        if (method === 'GET') {
          throw new ReefBeatError(`${address}${path}: not JSON`, 'invalid');
        }
        return null;
      }
    };
    const next = queue.then(run, run);
    queue = next.catch(() => {});
    return next;
  }

  const get = (path) => request('GET', path);

  return {
    address,
    /**
     * @description Tell the client the kind of device it talks to (a device
     *   known from /data, not asked who it is yet): the ReefWave quirk.
     * @param {string} type - hw_type.
     */
    setType(type) {
      hwType = type || hwType;
    },
    /**
     * @description The identity of the device.
     * @returns {Promise<object>} The raw /device-info.
     */
    async deviceInfo() {
      const info = await get('/device-info');
      const type = String(info?.hw_type ?? '');
      if (!info || typeof info !== 'object' || !type.startsWith('reef-')) {
        throw new ReefBeatError(`${address}: not a ReefBeat device`, 'not_reefbeat');
      }
      hwType = type;
      return info;
    },
    get,
    dashboard: () => get('/dashboard'),
    mode: () => get('/mode'),
    configuration: () => get('/configuration'),
    headSettings: (head) => get(`/head/${Number(head)}/settings`),
    deviceSettings: () => get('/device-settings'),
    /** @param {boolean} on - Maintenance on or off. */
    setMaintenance: (on) =>
      on ? request('POST', '/maintenance', '') : request('DELETE', '/maintenance'),
    /** @param {boolean} on - Running (true) or off. */
    setPower: (on) => (on ? request('DELETE', '/off') : request('POST', '/off', '')),
    /** @description A ReefLED back to its program. */
    resumeProgram: () => request('POST', '/mode', { mode: 'auto' }),
    /** @param {boolean} on - Automatic filling of a ReefATO+. */
    setAutoFill: (on) => request('PUT', '/configuration', { auto_fill: Boolean(on) }),
    /** @description A ReefATO+ starts again after an empty reservoir. */
    resume: () => request('POST', '/resume'),
    /**
     * @description A manual dose of a ReefDose.
     * @param {number} head - 1 to 4.
     * @param {number} volume - Milliliters.
     */
    dose: (head, volume) =>
      request('POST', `/head/${Number(head)}/manual`, {
        manual_dose_scheduled: true,
        volume,
      }),
    /** @description A ReefMat advances its fleece. */
    advance: () => request('POST', '/advance', ''),
    /**
     * @description Automatic advance of a ReefMat (the whole configuration).
     * @param {boolean} on - On or off.
     */
    async setAutoAdvance(on) {
      const configuration = await get('/configuration');
      if (!configuration || typeof configuration !== 'object') {
        throw new ReefBeatError(`${address}/configuration: empty`, 'invalid');
      }
      return request('PUT', '/configuration', { ...configuration, auto_advance: Boolean(on) });
    },
  };
}

export { DEFAULT_TIMEOUT_MS, ReefBeatError, cleanAddress, parseAddresses, createReefBeatClient };
