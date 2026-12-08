// The devices Gladys receives: the rules of the core the fake Gladys does not
// check (min / max / read_only / has_feedback everywhere, known category /
// type / unit, poll), the reading of each kind of device, the states; and the
// HTTP client (addresses, requests, the ReefWave quirk) and the SSDP answers.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEVICE_FEATURE_CATEGORIES,
  DEVICE_FEATURE_TYPES,
  DEVICE_FEATURE_UNITS,
} from '@gladysassistant/integration-sdk';
import { buildDevices, buildStates, deviceName } from '../src/device.js';
import {
  parseIdentity,
  parseAto,
  parseDose,
  parseLed,
  parseMat,
  parseRun,
  parseWave,
  modelLabel,
  readDevice,
} from '../src/reefbeat.js';
import {
  cleanAddress,
  parseAddresses,
  createReefBeatClient,
  ReefBeatError,
} from '../src/reefbeat-api.js';
import { ssdpHosts, probeHosts, MAX_PROBES } from '../src/discovery.js';
import { DEVICES, startFakeDevice } from './helpers/reefbeat.js';

const gladys = {
  externalIds: (type, id) => ({
    device: `ext:t:${type}:${id}`,
    feature: (key) => `ext:t:${type}:${id}:${key}`,
  }),
};
const route = (kind, path) => DEVICES[kind].routes[path];
const entry = (kind, values) => ({
  identity: parseIdentity(DEVICES[kind].info, '192.168.1.40'),
  values,
});
const doseValues = () =>
  parseDose(
    route('dose', '/dashboard'),
    route('dose', '/mode'),
    new Map([1, 2, 3, 4].map((head) => [head, route('dose', `/head/${head}/settings`)])),
    route('dose', '/device-settings'),
  );
const ENTRIES = [
  entry('ato', parseAto(route('ato', '/dashboard'), route('ato', '/configuration'))),
  entry('dose', doseValues()),
  entry('led', parseLed(route('led', '/dashboard'), 'RSLED90')),
  entry('led2', parseLed(route('led2', '/dashboard'), 'RSLED115')),
  entry('mat', parseMat(route('mat', '/dashboard'))),
  entry('run', parseRun(route('run', '/dashboard'))),
  entry('wave', parseWave(route('wave', '/mode'))),
];
const keysOf = (device) => device.features.map((f) => f.external_id.split(':').at(-1));

test('identities: kind, model name, stable id; unsupported and foreign devices', () => {
  assert.deepEqual(parseIdentity(DEVICES.dose.info, '10.0.0.5'), {
    id: 'd0d0d0d0d004',
    hwid: 'd0d0d0d0d004',
    kind: 'dose',
    type: 'reef-dosing',
    model: 'RSDOSE4',
    label: 'ReefDose 4',
    name: 'RSDOSE4-000000004',
    address: '10.0.0.5',
  });
  assert.equal(parseIdentity(DEVICES.control.info, 'x').kind, null);
  assert.equal(parseIdentity({ hw_type: 'reef-ato' }, 'x'), null, 'no hwid');
  assert.equal(parseIdentity({ hwid: 'AB:CD', hw_type: 'reef-ato' }, 'x').id, 'ab-cd');
  assert.deepEqual(
    [
      modelLabel('led', 'RSLED160'),
      modelLabel('wave', 'RSWAVE45'),
      modelLabel('ato', 'RSATO+'),
      modelLabel('mat', 'RSMAT'),
      modelLabel('dose', ''),
    ],
    ['ReefLED 160', 'ReefWave 45', 'ReefATO+', 'ReefMat', 'ReefDose'],
  );
});

test('every feature: known category, type and unit, bounds and flags', () => {
  const devices = buildDevices(gladys, ENTRIES, 'fr');
  assert.equal(devices.length, ENTRIES.length);
  const categories = Object.values(DEVICE_FEATURE_CATEGORIES);
  const types = Object.values(DEVICE_FEATURE_TYPES).flatMap((group) => Object.values(group));
  const units = Object.values(DEVICE_FEATURE_UNITS);
  for (const device of devices) {
    assert.equal(device.should_poll, false);
    assert.equal(device.poll_frequency, undefined);
    assert.ok(device.name.length > 0 && device.name.length <= 60, device.name);
    assert.deepEqual(
      device.params.map((p) => p.name),
      ['REEFBEAT_ADDRESS', 'REEFBEAT_MODEL', 'REEFBEAT_HWID'],
    );
    assert.deepEqual(keysOf(device).slice(0, 3), ['mode', 'maintenance', 'power']);
    for (const feature of device.features) {
      assert.ok(categories.includes(feature.category), feature.category);
      assert.ok(types.includes(feature.type), `${feature.category}/${feature.type}`);
      if (feature.unit) assert.ok(units.includes(feature.unit), feature.unit);
      for (const key of ['min', 'max', 'read_only', 'has_feedback'])
        assert.notEqual(feature[key], undefined, `${feature.external_id}.${key}`);
      assert.ok(feature.min <= feature.max, feature.external_id);
      if (feature.category === 'counter-sensor') assert.equal(feature.unit, undefined);
      // Only the switches are commands.
      assert.equal(feature.read_only, feature.category !== 'switch', feature.external_id);
      assert.ok(feature.name.length <= 80);
    }
  }
  const [ato, dose, led, led2, mat, run, wave] = devices;
  assert.equal(ato.external_id, 'ext:t:ato:a1b2c3d4e5f6');
  assert.deepEqual(keysOf(ato).slice(3), [
    'volume_left',
    'days_left',
    'today_volume',
    'today_fills',
    'total_fills',
    'water_level',
    'leak',
    'temperature',
    'auto_fill',
  ]);
  assert.equal(ato.features.find((f) => f.external_id.endsWith(':leak')).category, 'leak-sensor');
  assert.equal(ato.features.find((f) => f.external_id.endsWith(':volume_left')).unit, 'milliliter');
  assert.equal(keysOf(dose).length, 3 + 4 * 4, 'four features per head, set up or not');
  assert.equal(
    dose.features.find((f) => f.external_id.endsWith(':head-2-days')).name,
    'Tête 2 · KH/Alkalinity (Foundation B) · jours restants',
  );
  assert.deepEqual(keysOf(led).slice(3), ['white', 'blue', 'moon', 'temperature']);
  assert.deepEqual(keysOf(led2).slice(3), ['intensity', 'moon', 'temperature']);
  assert.deepEqual(keysOf(mat).slice(3), [
    'remaining_length',
    'days_left',
    'roll_level',
    'auto_advance',
  ]);
  assert.deepEqual(keysOf(run).slice(3), [
    'pump-1-speed',
    'pump-1-temperature',
    'pump-1-state',
    'pump-2-speed',
    'pump-2-temperature',
    'pump-2-state',
  ]);
  assert.equal(
    run.features.find((f) => f.external_id.endsWith(':pump-2-speed')).name,
    'Pompe 2 · DC Skimmer 600 · vitesse',
  );
  assert.equal(keysOf(wave).length, 3);
  assert.equal(deviceName(ENTRIES[0].identity), 'ReefATO+ e5f6');
});

test('readings: ATO, doser, G1 and G2 lamps, roll, pumps, wave', () => {
  assert.deepEqual(ENTRIES[0].values, {
    mode: 'auto',
    volumeLeft: 7400,
    daysLeft: 9,
    todayVolume: 640,
    todayFills: 6,
    totalFills: 812,
    waterLevel: 'desired_level_1',
    leak: 0,
    temperature: 25.43,
    autoFill: true,
  });
  const dose = doseValues();
  assert.equal(dose.stockAlertDays, 2);
  assert.deepEqual(dose.heads[1], {
    head: 2,
    state: 'on',
    supplement: 'KH/Alkalinity (Foundation B)',
    shortName: 'KH',
    dailyDose: 30,
    dosedToday: 20,
    remainingDays: 3,
    stockLevel: 'high',
    container: 95.2,
  });
  assert.equal(ENTRIES[2].values.g2, false);
  assert.equal(ENTRIES[3].values.g2, true);
  assert.equal(parseLed({ manual: { intensity: 40 } }, 'RSLEDX').g2, true, 'G2 by its levels');
  // A leak probe off or unplugged says nothing; a temperature probe off neither.
  const off = parseAto(
    {
      leak_sensor: { enabled: false, status: 'wet' },
      ato_sensor: { is_temp_enabled: false, current_read: 22 },
    },
    null,
  );
  assert.deepEqual([off.leak, off.temperature, off.autoFill], [null, null, null]);
  assert.equal(parseAto({ leak_sensor: { status: 'wet' } }, {}).leak, 1);
  assert.equal(
    parseRun({ pump_1: { missing_pump: true, state: 'operational' } }).pumps[0].state,
    'missing',
  );
  assert.deepEqual(parseWave(null), { mode: null });
});

test('states: rounded and bounded numbers, switches as 0 / 1, texts in the language', () => {
  const states = new Map(
    buildStates(gladys, ENTRIES, 'de').map((s) => [
      s.device_feature_external_id.split(':').slice(2).join(':'),
      s.text ?? s.state,
    ]),
  );
  assert.equal(states.get('ato:a1b2c3d4e5f6:mode'), 'Automatisch');
  assert.equal(states.get('ato:a1b2c3d4e5f6:water_level'), 'Normal');
  assert.equal(states.get('ato:a1b2c3d4e5f6:maintenance'), 0);
  assert.equal(states.get('ato:a1b2c3d4e5f6:power'), 1);
  assert.equal(states.get('ato:a1b2c3d4e5f6:auto_fill'), 1);
  assert.equal(states.get('dose:d0d0d0d0d004:head-1-container'), 1440.5);
  assert.equal(states.get('led:1ed2ed2ed115:mode'), 'Timer');
  assert.equal(states.get('mat:3a73a73a7300:roll_level'), 'Halb');
  assert.equal(states.get('run:a0a0a0a0a0a0:pump-1-state'), 'In Betrieb');
  // A value the device does not give is not sent; an unknown mode as said.
  const odd = buildStates(gladys, [entry('wave', { mode: 'cloud-sync' })], 'en');
  assert.deepEqual(
    odd.map((s) => s.text ?? s.state),
    ['cloud-sync', 0, 1],
  );
  assert.deepEqual(buildStates(gladys, [entry('wave', { mode: null })], 'en'), []);
});

test('addresses typed: trimmed, deduplicated, invalid ones dropped', () => {
  assert.equal(cleanAddress(' http://192.168.1.40/dashboard '), '192.168.1.40');
  assert.equal(cleanAddress('ReefDose.local:8080'), 'reefdose.local:8080');
  for (const bad of ['', '300.1.1.1', 'a b', '1.2.3.4:99999', 'x:1:2', '-bad-.lan'])
    assert.equal(cleanAddress(bad), '', bad);
  assert.deepEqual(parseAddresses('192.168.1.40, 192.168.1.41;192.168.1.40\nnope!'), [
    '192.168.1.40',
    '192.168.1.41',
  ]);
});

test('the client: readings, commands, one request at a time, errors', async (t) => {
  const device = await startFakeDevice('dose');
  t.after(() => device.close());
  const client = createReefBeatClient({ address: device.address });
  const info = await client.deviceInfo();
  assert.equal(info.hwid, 'd0d0d0d0d004');
  const { values, slow } = await readDevice(client, parseIdentity(info, device.address));
  assert.equal(values.heads.length, 4);
  assert.equal(slow.heads.get(1).container_volume, 1440.5);
  device.requests.length = 0;
  await readDevice(client, parseIdentity(info, device.address), { slow });
  assert.deepEqual(
    device.requests.map((r) => r.path),
    ['/dashboard', '/mode'],
    'the heads are not read again',
  );
  await Promise.all([client.dose(3, 1.5), client.setMaintenance(true), client.setPower(false)]);
  assert.deepEqual(
    device.requests.slice(2).map((r) => [r.method, r.path]),
    [
      ['POST', '/head/3/manual'],
      ['POST', '/maintenance'],
      ['POST', '/off'],
    ],
    'in order',
  );
  await assert.rejects(
    client.get('/nope'),
    (err) => err instanceof ReefBeatError && err.code === 'http',
  );
  device.down = true;
  await assert.rejects(client.dashboard(), (err) => err.code === 'unreachable');
  const silent = createReefBeatClient({ address: '127.0.0.1:9', timeoutMs: 300 });
  await assert.rejects(silent.deviceInfo(), (err) => err.code === 'unreachable');
});

test('the client: not a ReefBeat device, the ReefWave 503 quirk only on its writes', async (t) => {
  const wave = await startFakeDevice('wave', { waveQuirk: true });
  const ato = await startFakeDevice('ato', { waveQuirk: true });
  t.after(() => Promise.all([wave.close(), ato.close()]));
  const waveClient = createReefBeatClient({ address: wave.address });
  await waveClient.deviceInfo();
  await waveClient.setMaintenance(true);
  const atoClient = createReefBeatClient({ address: ato.address });
  await atoClient.deviceInfo();
  await assert.rejects(atoClient.setMaintenance(true), (err) => err.status === 503);
  ato.data.info.hw_type = 'router';
  await assert.rejects(atoClient.deviceInfo(), (err) => err.code === 'not_reefbeat');
});

test('SSDP: Red Sea-looking answers first, IPv4 only, deduplicated; probes bounded', async () => {
  const hosts = ssdpHosts([
    { source_ip: '192.168.1.1', headers: 'SERVER: Linux UPnP/1.0 router\r\n' },
    { source_ip: '192.168.1.40', headers: 'LOCATION: http://192.168.1.40:80/description.xml\r\n' },
    { source_ip: '192.168.1.40', headers: 'LOCATION: http://192.168.1.40:80/description.xml\r\n' },
    { source_ip: 'fe80::1', headers: '' },
    { source_ip: '192.168.1.41', headers: 'SERVER: Arduino/1.0 UPNP/1.1 esp32\r\n' },
  ]);
  assert.deepEqual(hosts, ['192.168.1.40', '192.168.1.41', '192.168.1.1']);
  assert.deepEqual(ssdpHosts(null), []);
  const asked = [];
  const found = await probeHosts(
    Array.from({ length: 100 }, (_, i) => `10.0.0.${i}`),
    async (host) => {
      asked.push(host);
      if (host === '10.0.0.3') return { id: 'x' };
      if (host === '10.0.0.4') throw new Error('refused');
      return null;
    },
  );
  assert.equal(asked.length, MAX_PROBES);
  assert.deepEqual(found, [{ id: 'x' }]);
});
