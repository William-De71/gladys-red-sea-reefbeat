// The whole integration against the fake Gladys of the SDK and made-up
// ReefBeat devices on 127.0.0.1 (test/helpers/reefbeat.js): finding them
// (typed addresses, SSDP, /data), devices and states, the triggers (mode,
// leak, supplement, connection), the commands and their switch, the widgets
// and their button, the Configuration screen.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { validateWidgetContent } from '@gladysassistant/integration-sdk';
import { createApp, LOST_GRACE_MS, OWN_COMMAND_MS } from '../src/app.js';
import { createReefBeatClient } from '../src/reefbeat-api.js';
import { LANGUAGES } from '../src/i18n.js';
import { startFakeReef, startFakeDevice } from './helpers/reefbeat.js';

const T0 = Date.parse('2026-12-08T09:00:00Z');
const ID = {
  ato: 'ext:test-integration:ato:a1b2c3d4e5f6',
  dose: 'ext:test-integration:dose:d0d0d0d0d004',
  led: 'ext:test-integration:led:1ed1ed1ed090',
  led2: 'ext:test-integration:led:1ed2ed2ed115',
  mat: 'ext:test-integration:mat:3a73a73a7300',
  run: 'ext:test-integration:run:a0a0a0a0a0a0',
  wave: 'ext:test-integration:wave:b0b0b0b0b025',
};
const ALL = ['ato', 'dose', 'led', 'led2', 'mat', 'run', 'wave', 'control'];

async function start(
  t,
  { config = {}, kinds = ALL, created = true, statePath = null, scan = null, reef = null } = {},
) {
  const fake = reef ?? (await startFakeReef(kinds));
  if (!reef) t.after(() => fake.close());
  const clock = { now: T0 };
  // SSDP answers name LAN addresses: they lead to the made-up devices.
  const lan = new Map();
  const gladys = createFakeGladys({
    config: { addresses: scan ? '' : fake.addresses.join(', '), language: 'en', ...config },
  });
  if (scan) {
    gladys.scanNetwork = async () =>
      scan(fake).map(([ip, kind, headers]) => {
        if (kind) lan.set(ip, fake.devices[kind].address);
        return { source_ip: ip, source_port: 1900, headers };
      });
  }
  const app = createApp(gladys, {
    createClient: ({ address, userAgent }) =>
      createReefBeatClient({ address: lan.get(address) ?? address, userAgent, timeoutMs: 1000 }),
    now: () => clock.now,
    sleep: async () => {},
    statePath,
    clock: false,
    timezone: 'Europe/Paris',
  });
  t.after(() => app.stop());
  await gladys.connect();
  await app.idle();
  if (created) {
    for (const device of gladys.fake.discoveredDevices) await gladys.fake.deviceCreated(device);
    await app.idle();
  }
  const read = async (ms = 30000) => {
    clock.now += ms;
    await app.read();
    await app.idle();
  };
  const events = (key) => gladys.fake.sceneEvents.filter((e) => e.key === key).map((e) => e.data);
  const device = (id) => gladys.fake.discoveredDevices.find((d) => d.external_id === id);
  const feature = (id, key) => device(id).features.find((f) => f.external_id === `${id}:${key}`);
  const state = (id, key) => gladys.fake.lastState(`${id}:${key}`);
  const writes = (kind) =>
    fake.devices[kind].requests
      .filter((r) => r.method !== 'GET')
      .map((r) => [r.method, r.path, r.body]);
  return { gladys, app, fake, clock, read, events, device, feature, state, writes };
}

test('reads every device: devices offered, states of the created ones, status shown', async (t) => {
  const { gladys, device, state } = await start(t);
  assert.equal(gladys.fake.discoveredDevices.length, 7, 'ReefControl is not offered');
  assert.equal(device(ID.ato).name, 'ReefATO+ e5f6');
  assert.equal(device(ID.dose).name, 'ReefDose 4 d004');
  assert.equal(device(ID.led).name, 'ReefLED 90 d090');
  assert.equal(state(ID.ato, 'volume_left'), 7400);
  assert.equal(state(ID.ato, 'temperature'), 25.43);
  assert.equal(state(ID.ato, 'leak'), 0);
  assert.equal(state(ID.ato, 'water_level'), 'Normal');
  assert.equal(state(ID.ato, 'auto_fill'), 1);
  assert.equal(state(ID.ato, 'mode'), 'Automatic');
  assert.equal(state(ID.ato, 'maintenance'), 0);
  assert.equal(state(ID.ato, 'power'), 1);
  assert.equal(state(ID.dose, 'head-2-container'), 95.2);
  assert.equal(state(ID.dose, 'head-2-today'), 20);
  assert.equal(state(ID.dose, 'head-2-days'), 3);
  assert.equal(state(ID.led, 'white'), 35);
  assert.equal(state(ID.led, 'temperature'), 31.2);
  assert.equal(state(ID.led2, 'intensity'), 60);
  assert.equal(state(ID.led2, 'mode'), 'Timer');
  assert.equal(state(ID.mat, 'remaining_length'), 18.4);
  assert.equal(state(ID.mat, 'roll_level'), 'Half');
  assert.equal(state(ID.run, 'pump-1-speed'), 75);
  assert.equal(state(ID.run, 'pump-2-state'), 'Running');
  assert.equal(state(ID.wave, 'mode'), 'Automatic');
  assert.equal(gladys.fake.connectionStatus.connected, true);
  assert.match(gladys.fake.connectionStatus.message.fr, /^7 appareil\(s\) ReefBeat répondent/);
  assert.equal(gladys.fake.sceneEvents.length, 0, 'the first reading fires nothing');
});

test('no state for devices the user did not create', async (t) => {
  const { gladys } = await start(t, { created: false, kinds: ['ato'] });
  assert.equal(gladys.fake.states.length, 0);
});

test('modes, the leak probe and a supplement running low, between two readings', async (t) => {
  const { fake, read, events, state } = await start(t, { kinds: ['ato', 'dose', 'mat'] });
  const ato = fake.devices.ato.data.routes['/dashboard'];
  const heads = fake.devices.dose.data.routes['/dashboard'].heads;
  ato.mode = 'empty';
  ato.leak_sensor.status = 'wet';
  heads[2].remaining_days = 2;
  fake.devices.mat.data.routes['/dashboard'].mode = 'end_of_roll';
  await read();
  await read();
  assert.deepEqual(
    events('mode_changed')
      .map((e) => [e.device, e.mode, e.previous_mode, e.mode_label])
      .sort(),
    [
      [ID.ato, 'empty', 'auto', 'Reservoir empty'],
      [ID.mat, 'end_of_roll', 'auto', 'End of roll'],
    ],
  );
  assert.deepEqual(
    events('leak_changed').map((e) => [e.device_name, e.state]),
    [['ReefATO+ e5f6', 'detected']],
  );
  assert.equal(state(ID.ato, 'leak'), 1);
  assert.deepEqual(
    events('supplement_low').map((e) => [
      e.device,
      e.head,
      e.supplement,
      e.remaining_days,
      e.container_ml,
    ]),
    [[ID.dose, '2', 'KH/Alkalinity (Foundation B)', 2, 95.2]],
    'once, not at every reading',
  );
  heads[2].remaining_days = 40;
  ato.leak_sensor.status = 'dry';
  await read();
  heads[2].remaining_days = 1;
  await read();
  assert.equal(events('supplement_low').length, 2, 'again after a refill');
  assert.deepEqual(
    events('leak_changed').map((e) => e.state),
    ['detected', 'cleared'],
  );
});

test('a supplement announced low is not announced again after a restart', async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'reefbeat-'));
  const statePath = join(dir, 'state.json');
  const reef = await startFakeReef(['dose']);
  t.after(() => reef.close());
  reef.devices.dose.data.routes['/dashboard'].heads[2].remaining_days = 1;
  const first = await start(t, { reef, statePath });
  assert.equal(first.events('supplement_low').length, 1);
  first.app.stop();
  const second = await start(t, { reef, statePath });
  assert.equal(second.events('supplement_low').length, 0);
});

test('commands are refused until allowed', async (t) => {
  const { gladys, device, feature, writes } = await start(t, { kinds: ['ato', 'dose'] });
  const ack = await gladys.fake.setValue(device(ID.ato), feature(ID.ato, 'maintenance'), 1);
  assert.equal(ack.success, false);
  assert.match(ack.error, /Allow commands/);
  const dose = await gladys.fake.sceneAction('manual_dose', {
    device: ID.dose,
    head: '1',
    volume: 5,
  });
  assert.equal(dose.success, false);
  const toast = await gladys.fake.widgetAction(
    'doser',
    'dose',
    { device: ID.dose },
    { values: { head: '1', volume: 2 } },
  );
  assert.match(toast.data.message.fr, /Autoriser les commandes/);
  assert.deepEqual([...writes('ato'), ...writes('dose')], [], 'nothing sent');
});

test('switches, scene actions and the doser button, without echo', async (t) => {
  const { gladys, device, feature, read, events, writes, clock, state, fake } = await start(t, {
    kinds: ['ato', 'dose', 'led', 'mat', 'wave'],
    config: { allow_control: true },
  });
  const set = (id, key, value) => gladys.fake.setValue(device(id), feature(id, key), value);
  assert.equal((await set(ID.ato, 'maintenance', 1)).success, true);
  await read(0);
  assert.equal(state(ID.ato, 'maintenance'), 1);
  assert.equal(state(ID.ato, 'mode'), 'Maintenance');
  assert.equal((await set(ID.ato, 'maintenance', 0)).success, true);
  assert.equal((await set(ID.ato, 'power', 0)).success, true);
  assert.equal((await set(ID.ato, 'auto_fill', 0)).success, true);
  assert.deepEqual(writes('ato'), [
    ['POST', '/maintenance', ''],
    ['DELETE', '/maintenance', undefined],
    ['POST', '/off', ''],
    ['PUT', '/configuration', { auto_fill: false }],
  ]);
  assert.equal((await set(ID.mat, 'auto_advance', 0)).success, true);
  assert.deepEqual(writes('mat').at(-1), [
    'PUT',
    '/configuration',
    { auto_advance: false, model: 'RSMAT500', schedule_enable: false },
  ]);
  assert.equal((await set(ID.ato, 'auto_advance', 0)).success, false, 'not a ReefMat');
  assert.equal((await set(ID.ato, 'volume_left', 0)).success, false, 'read-only');

  let ack = await gladys.fake.sceneAction('manual_dose', { device: ID.dose, head: '2', volume: 5 });
  assert.equal(ack.success, true, ack.error);
  assert.deepEqual(writes('dose'), [
    ['POST', '/head/2/manual', { manual_dose_scheduled: true, volume: 5 }],
  ]);
  for (const fields of [
    { device: ID.dose, head: '2', volume: 900 },
    { device: ID.dose, head: '4', volume: 5 },
    { device: ID.led, head: '1', volume: 5 },
  ]) {
    assert.equal((await gladys.fake.sceneAction('manual_dose', fields)).success, false);
  }
  assert.equal((await gladys.fake.sceneAction('mat_advance', { device: ID.mat })).success, true);
  assert.equal((await gladys.fake.sceneAction('ato_resume', { device: ID.ato })).success, true);
  assert.equal(
    (await gladys.fake.sceneAction('led_resume_program', { device: ID.led })).success,
    true,
  );
  assert.deepEqual(writes('mat').at(-1), ['POST', '/advance', '']);
  assert.deepEqual(writes('ato').at(-1), ['POST', '/resume', undefined]);
  assert.deepEqual(writes('led'), [['POST', '/mode', { mode: 'auto' }]]);
  const toast = await gladys.fake.widgetAction(
    'doser',
    'dose',
    { device: ID.dose },
    { values: { head: '1', volume: 2.5 } },
  );
  assert.match(toast.data.message.en, /Dosing 2.5 ml on head 1/);
  assert.deepEqual(writes('dose').at(-1), [
    'POST',
    '/head/1/manual',
    { manual_dose_scheduled: true, volume: 2.5 },
  ]);
  await read(0);
  assert.equal(events('mode_changed').length, 0, 'a change Gladys made is not announced');
  // Once the window is over, a change by someone else is announced again.
  clock.now += OWN_COMMAND_MS + 1000;
  fake.devices.wave.data.routes['/mode'].mode = 'feeding';
  fake.devices.ato.data.routes['/dashboard'].mode = 'auto';
  await read();
  assert.deepEqual(
    events('mode_changed')
      .map((e) => [e.device, e.mode])
      .sort(),
    [
      [ID.ato, 'auto'],
      [ID.wave, 'feeding'],
    ],
  );
});

test('a ReefWave answering 503 to a write it applied: done', async (t) => {
  const wave = await startFakeDevice('wave', { waveQuirk: true });
  t.after(() => wave.close());
  const { gladys, device, feature } = await start(t, {
    reef: { devices: { wave }, addresses: [wave.address], close: async () => {} },
    config: { allow_control: true },
  });
  const ack = await gladys.fake.setValue(device(ID.wave), feature(ID.wave, 'maintenance'), 1);
  assert.equal(ack.success, true, ack.error);
});

test('a device that stops answering: lost after the grace delay, then back', async (t) => {
  const { gladys, fake, read, events } = await start(t, { kinds: ['ato', 'led'] });
  fake.devices.led.down = true;
  await read();
  assert.equal(gladys.fake.connectionStatus.connected, true, 'the ATO still answers');
  assert.match(
    gladys.fake.connectionStatus.message.en,
    /1 of 2 ReefBeat devices answering. Silent: ReefLED 90 d090/,
  );
  await read(LOST_GRACE_MS);
  await read();
  assert.deepEqual(
    events('connection_changed').map((e) => [e.device, e.state]),
    [[ID.led, 'lost']],
  );
  fake.devices.led.down = false;
  await read();
  assert.deepEqual(
    events('connection_changed').map((e) => e.state),
    ['lost', 'back'],
  );
  assert.equal(gladys.fake.connectionStatus.connected, true);
});

test('the SSDP scan of Gladys finds the devices, other UPnP devices are ignored', async (t) => {
  const { gladys, device } = await start(t, {
    kinds: ['ato', 'dose'],
    scan: () => [
      [
        '192.168.1.40',
        'ato',
        'HTTP/1.1 200 OK\r\nLOCATION: http://192.168.1.40:80/description.xml\r\n',
      ],
      ['192.168.1.41', 'dose', 'HTTP/1.1 200 OK\r\nSERVER: Arduino/1.0 UPNP/1.1 esp32\r\n'],
      ['192.168.1.1', null, 'HTTP/1.1 200 OK\r\nSERVER: Linux UPnP/1.0 router\r\n'],
    ],
  });
  assert.deepEqual(gladys.fake.discoveredDevices.map((d) => d.external_id).sort(), [
    ID.ato,
    ID.dose,
  ]);
  assert.equal(
    device(ID.ato).params.find((p) => p.name === 'REEFBEAT_ADDRESS').value,
    '192.168.1.40',
  );
});

test('devices found are remembered: a restart reads them before any scan', async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'reefbeat-'));
  const statePath = join(dir, 'state.json');
  const reef = await startFakeReef(['mat']);
  t.after(() => reef.close());
  await start(t, { reef, statePath });
  const again = await start(t, { reef, statePath, config: { addresses: '' } });
  assert.deepEqual(
    again.gladys.fake.discoveredDevices.map((d) => d.external_id),
    [ID.mat],
  );
  assert.equal(again.state(ID.mat, 'remaining_length'), 18.4);
});

test('widgets: valid in every language, with and without commands', async (t) => {
  const { gladys, fake, read } = await start(t, { config: { allow_control: true } });
  fake.devices.ato.data.routes['/dashboard'].leak_sensor.status = 'wet';
  fake.devices.run.down = true;
  await read();
  for (const language of LANGUAGES) {
    for (const [key, settings] of [
      ['aquarium', {}],
      ['doser', {}],
      ['doser', { device: ID.dose }],
    ]) {
      const ack = await gladys.fake.widgetGet(key, { language, settings });
      assert.equal(ack.success, true, ack.error);
      assert.deepEqual(validateWidgetContent(ack.data.content), [], `${key} ${language}`);
    }
  }
  const aquarium = (await gladys.fake.widgetGet('aquarium', { language: 'fr' })).data.content;
  assert.deepEqual(
    aquarium.components.filter((c) => c.type === 'value').map((c) => [c.label, c.value, c.unit]),
    [
      ['Réservoir osmo', 7.4, 'L'],
      ['Réservoir', 9, 'j'],
      ['KH', 3, 'j'],
      ['ReefMat', 18.4, 'm'],
      ['Rouleau', 41, 'j'],
    ],
  );
  const rows = aquarium.components.find((c) => c.type === 'status').items;
  assert.deepEqual(
    rows.slice(0, 2).map((r) => [r.label, r.value, r.color]),
    [
      ['ReefATO+ e5f6', 'Fuite détectée !', 'danger'],
      ['ReefDose 4 d004', 'Automatique', 'success'],
    ],
  );
  assert.equal(rows.find((r) => r.label.startsWith('ReefRun')).color, 'danger');
  const doser = (await gladys.fake.widgetGet('doser', { language: 'en' })).data.content;
  const cards = doser.components.find((c) => c.type === 'card-list').items;
  assert.deepEqual(
    cards.map((c) => [c.title, c.badge?.text]),
    [
      ['Calcium (Foundation A)', '120 d left'],
      ['KH/Alkalinity (Foundation B)', '3 d left'],
      ['Magnesium (Foundation C)', '60 d left'],
    ],
    'the head not set up is left out',
  );
  assert.equal(cards[1].subtitle, 'Head 2 · 30 ml/day · 20 ml today · 95 ml left');
  const button = doser.components.find((c) => c.type === 'button');
  assert.deepEqual(button.action.params, { device: ID.dose });
  assert.deepEqual(
    button.action.fields[0].options.map((o) => o.value),
    ['1', '2', '3'],
  );
  await gladys.fake.configUpdated({ ...gladys.fake.config, allow_control: false });
  const readOnly = (await gladys.fake.widgetGet('doser')).data.content;
  assert.equal(
    readOnly.components.some((c) => c.type === 'button'),
    false,
  );
});

test('widgets and status before any device is found', async (t) => {
  const { gladys } = await start(t, { kinds: [], config: { addresses: '' } });
  assert.match(gladys.fake.connectionStatus.message.en, /No ReefBeat device found/);
  for (const key of ['aquarium', 'doser']) {
    const content = (await gladys.fake.widgetGet(key)).data.content;
    assert.deepEqual(validateWidgetContent(content), []);
    assert.equal(content.components.length, 1);
  }
});

test('Test the connection: the scan, each device, the unsupported ones, the commands switch', async (t) => {
  const { gladys, fake } = await start(t, { kinds: ['ato', 'led', 'control'] });
  fake.devices.led.down = true;
  const ack = await gladys.fake.action('test_connection');
  assert.equal(ack.success, true, ack.error);
  const lines = ack.data.message.en.split('\n');
  assert.equal(lines[0], 'Network scan: 0 UPnP device(s) answered.');
  assert.match(lines[1], /^✓ ReefATO\+ e5f6 \(RSATO\+\) at 127\.0\.0\.1:\d+: Automatic$/);
  assert.match(lines[2], /^✗ ReefLED 90 d090 \(RSLED90\) at 127\.0\.0\.1:\d+ does not answer/);
  assert.match(lines[3], /^– RSCONTROL at 127\.0\.0\.1:\d+: not supported yet\.$/);
  assert.match(lines[4], /off \(see "Allow commands"\)/);
});
