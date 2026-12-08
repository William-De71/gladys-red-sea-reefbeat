// -----------------------------------------------------------------------------
// Entry point of the Red Sea ReefBeat external integration.
//
// Brings the Red Sea ReefBeat aquarium devices into Gladys, on the local
// network, without the Red Sea cloud:
//   - devices: ReefATO+ (reservoir, fills, leak probe, temperature), ReefDose
//     2 / 4 (supplement left per head, daily doses), ReefLED (channels, moon,
//     lamp temperature), ReefMat (roll left), ReefRun (pumps), ReefWave
//     (mode); maintenance and on/off switches on each;
//   - scene triggers: a mode changes, the ATO leak probe, a supplement runs
//     low, a device lost or back;
//   - scene actions: manual dose, advance the ReefMat, restart the ReefATO+,
//     ReefLED back to its program;
//   - dashboard widgets: the aquarium at a glance and the doser.
//
// This file only wires the SDK client: the handlers are in src/app.js.
//
// Environment variables provided by the Gladys supervisor:
//   GLADYS_HOST_API_URL / GLADYS_INTEGRATION_TOKEN / GLADYS_INTEGRATION_SELECTOR
// The SDK reads them automatically: `new GladysIntegration()` is enough.
// -----------------------------------------------------------------------------

import { readFileSync } from 'node:fs';
import { GladysIntegration, logger } from '@gladysassistant/integration-sdk';
import { createApp } from './src/app.js';

const { version, homepage } = JSON.parse(
  readFileSync(new URL('./package.json', import.meta.url), 'utf8'),
);

const gladys = new GladysIntegration();
createApp(gladys, { userAgent: `gladys-red-sea-reefbeat/${version} (+${homepage})` });

// --- Startup -----------------------------------------------------------------------
logger.info(`Starting the Red Sea ReefBeat integration ${version}...`);
gladys.connect().catch((err) => {
  logger.error('Initial connection failed', err);
  process.exit(1);
});
