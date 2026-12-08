// -----------------------------------------------------------------------------
// Scene triggers and actions of the ReefBeat integration.
//
// Triggers (one event per transition between two readings, never in answer
// to a command Gladys sent itself: the devices it changes are marked for a
// while, see app.js):
//   - mode_changed        a device changes mode: maintenance, feeding,
//                         emergency, an empty ReefATO+ reservoir, the end of a
//                         ReefMat roll, back to automatic…;
//   - leak_changed        the leak probe of a ReefATO+ gets wet or dry again;
//   - supplement_low      a ReefDose head has as few days of supplement left
//                         as the stock alert of the doser (2 days by
//                         default), once until it is refilled;
//   - connection_changed  a device stops answering (lost, after a grace
//                         delay) or answers again (back).
// The data carry the external id of the device under `device`: the scene
// filter on a device compares it.
//
// Actions: a manual dose, advance a ReefMat, restart a ReefATO+ after an
// empty reservoir, hand a ReefLED back to its program. The keys, fields,
// options and variables are forever.
// -----------------------------------------------------------------------------

const TRIGGERS = {
  MODE_CHANGED: 'mode_changed',
  LEAK_CHANGED: 'leak_changed',
  SUPPLEMENT_LOW: 'supplement_low',
  CONNECTION_CHANGED: 'connection_changed',
};
const SCENE_ACTIONS = {
  MANUAL_DOSE: 'manual_dose',
  MAT_ADVANCE: 'mat_advance',
  ATO_RESUME: 'ato_resume',
  LED_RESUME: 'led_resume_program',
};
const LEAK_STATES = { DETECTED: 'detected', CLEARED: 'cleared' };
const CONNECTION = { LOST: 'lost', BACK: 'back' };
const DOSE = { MIN_ML: 0.1, MAX_ML: 500 };

const clip = (value, max) => String(value ?? '').slice(0, max);

export { TRIGGERS, SCENE_ACTIONS, LEAK_STATES, CONNECTION, DOSE, clip };
