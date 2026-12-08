// Made-up ReefBeat devices served over HTTP on 127.0.0.1, one server per
// device, answering like the real ones: the shapes of /device-info,
// /dashboard, /mode, /configuration, /head/<n>/settings and
// /device-settings, and the commands (maintenance, off, mode, resume,
// configuration, manual dose, advance). The values are invented; the field
// names are those of the devices (see src/reefbeat-api.js).
//
// Each device records the requests it gets (`requests`) and keeps a state the
// tests change between two readings (`data`).

import { createServer } from 'node:http';

const clone = (value) => JSON.parse(JSON.stringify(value));

const DEVICES = {
  ato: {
    info: {
      hw_model: 'RSATO+',
      hw_type: 'reef-ato',
      hwid: 'a1b2c3d4e5f6',
      name: 'RSATO+0000000001',
    },
    routes: {
      '/dashboard': {
        mode: 'auto',
        volume_left: 7400,
        days_till_empty: 9,
        today_volume_usage: 640,
        today_fills: 6,
        total_fills: 812,
        water_level: 'desired_level_1',
        is_pump_on: false,
        ato_sensor: {
          connected: true,
          is_temp_enabled: true,
          temperature_probe_status: 'connected',
          current_read: 25.43,
        },
        leak_sensor: { enabled: true, connected: true, status: 'dry', buzzer_enabled: true },
      },
      '/configuration': { auto_fill: true, auto_delay: 30, leak: { sensor_enabled: true } },
      '/mode': { mode: 'auto' },
    },
  },
  dose: {
    info: {
      hw_model: 'RSDOSE4',
      hw_type: 'reef-dosing',
      hwid: 'd0d0d0d0d004',
      name: 'RSDOSE4-000000004',
    },
    routes: {
      '/dashboard': {
        battery_level: 'high',
        heads: {
          1: {
            state: 'on',
            supplement: 'Calcium (Foundation A)',
            daily_dose: 12,
            daily_doses: 4,
            auto_dosed_today: 6,
            manual_dosed_today: 0,
            remaining_days: 120,
            stock_level: 'high',
          },
          2: {
            state: 'on',
            supplement: 'KH/Alkalinity (Foundation B)',
            daily_dose: 30,
            daily_doses: 6,
            auto_dosed_today: 15,
            manual_dosed_today: 5,
            remaining_days: 3,
            stock_level: 'high',
          },
          3: {
            state: 'on',
            supplement: 'Magnesium (Foundation C)',
            daily_dose: 8,
            daily_doses: 2,
            auto_dosed_today: 4,
            manual_dosed_today: 0,
            remaining_days: 60,
            stock_level: 'high',
          },
          4: {
            state: 'not-setup',
            supplement: '',
            daily_dose: 0,
            auto_dosed_today: 0,
            manual_dosed_today: 0,
            remaining_days: 0,
            stock_level: 'off',
          },
        },
      },
      '/mode': { mode: 'auto' },
      '/device-settings': { stock_alert_days: 2, dosing_waiting_period: 600 },
      '/head/1/settings': {
        container_volume: 1440.5,
        supplement: { name: 'Calcium (Foundation A)', short_name: 'Ca' },
      },
      '/head/2/settings': {
        container_volume: 95.2,
        supplement: { name: 'KH/Alkalinity (Foundation B)', short_name: 'KH' },
      },
      '/head/3/settings': {
        container_volume: 480,
        supplement: { name: 'Magnesium (Foundation C)', short_name: 'Mg' },
      },
      '/head/4/settings': { container_volume: 0, supplement: { name: '', short_name: '' } },
    },
  },
  led: {
    info: {
      hw_model: 'RSLED90',
      hw_type: 'reef-lights',
      hwid: '1ed1ed1ed090',
      name: 'RSLED90-0000000090',
    },
    routes: {
      '/dashboard': {
        mode: 'auto',
        current_program: { name: 'Reef day' },
        manual: { white: 35, blue: 80, moon: 0, fan: 20, temperature: 31.2 },
        acclimation: { enabled: false, remaining_days: 0 },
        moon_phase: { enabled: true, name: 'Full Moon' },
      },
      '/mode': { mode: 'auto' },
    },
  },
  led2: {
    info: {
      hw_model: 'RSLED115',
      hw_type: 'reef-lights',
      hwid: '1ed2ed2ed115',
      name: 'RSLED115-000000115',
    },
    routes: {
      '/dashboard': {
        mode: 'timer',
        manual: { kelvin: 14000, intensity: 60, moon: 5, temperature: 28.9 },
      },
    },
  },
  mat: {
    info: {
      hw_model: 'RSMAT',
      hw_type: 'reef-mat',
      hwid: '3a73a73a7300',
      name: 'RSMAT-0000000300',
    },
    routes: {
      '/dashboard': {
        mode: 'auto',
        auto_advance: true,
        remaining_length: 18.4,
        days_till_end_of_roll: 41,
        roll_level: 'half',
        unclean_sensor: false,
      },
      '/configuration': { auto_advance: true, model: 'RSMAT500', schedule_enable: false },
    },
  },
  run: {
    info: {
      hw_model: 'RSRUN',
      hw_type: 'reef-run',
      hwid: 'a0a0a0a0a0a0',
      name: 'RSRUN-0000000001',
    },
    routes: {
      '/dashboard': {
        mode: 'auto',
        pump_1: {
          name: 'ReefRun 7000',
          type: 'return',
          intensity: 75,
          state: 'operational',
          temperature: 41.3,
        },
        pump_2: {
          name: 'DC Skimmer 600',
          type: 'skimmer',
          intensity: 60,
          state: 'operational',
          temperature: 36.8,
        },
      },
    },
  },
  wave: {
    info: {
      hw_model: 'RSWAVE25',
      hw_type: 'reef-wave',
      hwid: 'b0b0b0b0b025',
      name: 'RSWAVE25-000000025',
    },
    routes: { '/mode': { mode: 'auto' } },
  },
  control: {
    info: {
      hw_model: 'RSCONTROL',
      hw_type: 'reef-control',
      hwid: 'c0c0c0c0c0c0',
      name: 'RSCONTROL-1',
    },
    routes: {},
  },
};

/**
 * @description Start one made-up device.
 * @param {string} kind - A key of DEVICES.
 * @param {object} [options] - `{ waveQuirk }` (503 to the writes).
 * @returns {Promise<object>} `{ address, data, requests, down, close }`.
 */
async function startFakeDevice(kind, { waveQuirk = false } = {}) {
  const spec = DEVICES[kind];
  const data = { info: clone(spec.info), routes: clone(spec.routes) };
  const requests = [];
  const device = { data, requests, down: false };
  const server = createServer((req, res) => {
    let body = '';
    req.on('data', (chunk) => (body += chunk));
    req.on('end', () => {
      let parsed;
      try {
        parsed = body ? JSON.parse(body) : undefined;
      } catch {
        parsed = body;
      }
      requests.push({ method: req.method, path: req.url, body: parsed });
      if (device.down) {
        req.socket.destroy();
        return;
      }
      const send = (status, value) => {
        res.writeHead(status, { 'content-type': 'application/json' });
        res.end(value === undefined ? '' : JSON.stringify(value));
      };
      if (req.method === 'GET') {
        if (req.url === '/device-info') return send(200, data.info);
        if (req.url in data.routes) return send(200, data.routes[req.url]);
        return send(404, { success: false });
      }
      const write = (status = 200) =>
        send(waveQuirk ? 503 : status, { success: true, message: 'ok' });
      const setMode = (mode) => {
        if (data.routes['/dashboard']) data.routes['/dashboard'].mode = mode;
        if (data.routes['/mode']) data.routes['/mode'].mode = mode;
      };
      if (req.url === '/maintenance') {
        setMode(req.method === 'POST' ? 'maintenance' : 'auto');
        return write();
      }
      if (req.url === '/off') {
        setMode(req.method === 'POST' ? 'off' : 'auto');
        return write();
      }
      if (req.url === '/mode' && req.method === 'POST') {
        setMode(parsed?.mode ?? 'auto');
        return write();
      }
      if (req.url === '/configuration' && req.method === 'PUT') {
        Object.assign(data.routes['/configuration'], parsed);
        if (kind === 'mat') data.routes['/dashboard'].auto_advance = parsed.auto_advance;
        return write();
      }
      if (['/resume', '/advance'].includes(req.url) || /^\/head\/\d\/manual$/.test(req.url)) {
        return write();
      }
      return send(404, { success: false });
    });
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  device.address = `127.0.0.1:${server.address().port}`;
  device.close = () =>
    new Promise((resolve) => {
      server.closeAllConnections?.();
      server.close(resolve);
    });
  return device;
}

/**
 * @description Start several made-up devices.
 * @param {string[]} kinds - Keys of DEVICES.
 * @returns {Promise<object>} The devices by kind, and `addresses`, `close`.
 */
async function startFakeReef(kinds) {
  const devices = {};
  for (const kind of kinds) devices[kind] = await startFakeDevice(kind);
  return {
    devices,
    addresses: kinds.map((kind) => devices[kind].address),
    close: () => Promise.all(Object.values(devices).map((device) => device.close())),
  };
}

export { DEVICES, startFakeDevice, startFakeReef };
