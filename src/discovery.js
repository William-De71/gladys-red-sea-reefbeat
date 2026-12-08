// -----------------------------------------------------------------------------
// Finding the ReefBeat devices on the local network.
//
// Every ReefBeat device serves a UPnP description (`/description.xml`,
// manufacturer RedSea) and is expected to answer an SSDP search. The
// integration container sits behind the Docker bridge, where multicast never
// reaches the LAN: the M-SEARCH goes through the mediated scan of Gladys
// (`scanNetwork('ssdp')`, search target `ssdp:all`, so the devices answer to
// the sender), which relays the raw answers of every UPnP device of the
// network. Each answering address is then asked `GET /device-info` in
// unicast (unicast crosses the bridge): only the answers whose `hw_type`
// starts with `reef-` are kept. A Red Sea answer (LOCATION on
// description.xml) is asked first, and at most MAX_PROBES addresses are.
//
// The SSDP answer of a ReefBeat device has not been captured: when the scan
// finds nothing, the addresses typed in the configuration still work (and
// the devices already known keep theirs, see app.js).
// -----------------------------------------------------------------------------

import { isIP } from 'node:net';

const SSDP_ST = 'ssdp:all';
const SCAN_SECONDS = 5;
const MAX_PROBES = 48;
const PROBE_CONCURRENCY = 8;

/**
 * @description The addresses of an SSDP scan, Red Sea-looking ones first.
 * @param {Array} results - `scanNetwork('ssdp')` results.
 * @returns {string[]} IPv4 addresses, deduplicated.
 */
function ssdpHosts(results) {
  const first = [];
  const others = [];
  for (const result of Array.isArray(results) ? results : []) {
    const ip = String(result?.source_ip ?? '');
    if (isIP(ip) !== 4 || first.includes(ip) || others.includes(ip)) continue;
    const headers = String(result?.headers ?? '');
    const location = /^LOCATION:\s*(.+?)\s*$/im.exec(headers)?.[1] ?? '';
    const server = /^SERVER:\s*(.+?)\s*$/im.exec(headers)?.[1] ?? '';
    const redSea = /description\.xml$/i.test(location) || /esp32|arduino|redsea|reef/i.test(server);
    (redSea ? first : others).push(ip);
  }
  return [...first, ...others];
}

/**
 * @description Run the mediated SSDP scan.
 * @param {object} gladys - SDK client.
 * @param {object} [options] - `{ logger, timeoutSeconds }`.
 * @returns {Promise<{ hosts: string[], error: string|null }>} The addresses
 *   that answered and why the scan failed, if it did.
 */
async function ssdpScan(gladys, { logger, timeoutSeconds = SCAN_SECONDS } = {}) {
  try {
    const results = await gladys.scanNetwork('ssdp', { timeoutSeconds });
    return { hosts: ssdpHosts(results), error: null };
  } catch (error) {
    if (error?.status === 403) {
      logger?.warn(
        'ReefBeat: Gladys refused the network scan (reinstall the integration to accept its network discovery)',
      );
      return { hosts: [], error: 'forbidden' };
    }
    if (error?.status === 429 || error?.status === 409) {
      return { hosts: [], error: 'busy' };
    }
    logger?.warn(`ReefBeat: network scan failed: ${error?.message ?? error}`);
    return { hosts: [], error: 'failed' };
  }
}

/**
 * @description Ask addresses who they are, a few at a time.
 * @param {string[]} hosts - Addresses.
 * @param {Function} identify - `(address) => Promise<object|null>` (the
 *   identity, null when it is not a ReefBeat device).
 * @returns {Promise<object[]>} The identities found.
 */
async function probeHosts(hosts, identify) {
  const queue = hosts.slice(0, MAX_PROBES);
  const found = [];
  const worker = async () => {
    while (queue.length > 0) {
      const host = queue.shift();
      const identity = await identify(host).catch(() => null);
      if (identity) found.push(identity);
    }
  };
  await Promise.all(Array.from({ length: PROBE_CONCURRENCY }, worker));
  return found;
}

export { SSDP_ST, SCAN_SECONDS, MAX_PROBES, ssdpHosts, ssdpScan, probeHosts };
