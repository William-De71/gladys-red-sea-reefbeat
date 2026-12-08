# CLAUDE.md

Project rules for coding assistants (Claude Code reads this file) and for human
contributors.

## What this is

A Gladys Assistant **external integration** for the **Red Sea ReefBeat**
aquarium devices: a Node.js service (Node 22+, ESM, no build step) that runs
in its own sandboxed Docker container and talks to Gladys through
[`@gladysassistant/integration-sdk`](https://github.com/GladysAssistant/integration-sdk-js),
its only runtime dependency. It reads ReefATO+, ReefDose 2 / 4, ReefLED (G1 and
G2), ReefMat, ReefRun and ReefWave over their local web server (plain HTTP,
port 80, no login): `GET /device-info` (hwid, hw_type, hw_model),
`/dashboard`, `/mode`, `/configuration`, `/head/<n>/settings`,
`/device-settings`; commands `POST|DELETE /maintenance`, `POST|DELETE /off`,
`POST /mode {mode: 'auto'}` (ReefLED), `PUT /configuration` (ATO `auto_fill`,
Mat `auto_advance`, the whole Mat configuration), `POST /resume`,
`POST /advance`, `POST /head/<n>/manual`. Facts learned from the open source
Home Assistant integration Elwinmage/ha-reefbeat-component (MIT) and the
answers of real devices it publishes (no code nor captured data copied);
never tested against real devices. Transport: local. Discovery: the mediated
SSDP scan of Gladys (`ssdp:all`) + `GET /device-info` on each address that
answers, the addresses typed in the configuration, and the devices kept in
/data. ReefControl and ReefPower are not supported (listed by "Test the
connection").

## Commands

```bash
npm install
npm test                                  # node --test, the built-in runner
node --test test/app.test.js              # one file
DEBUG=gladys-integration-sdk npm test     # with the SDK debug logs
npm run coverage                          # tests with the coverage of node --test
npm run lint                              # ESLint
npm run format:check                      # Prettier, as the CI runs it
npm run format                            # Prettier, fix in place
npx github:GladysAssistant/integration-store . --skip-image-check   # store checks
scripts/build-cover.sh                    # cover.jpg from docs/assets/cover.svg
docs/illustrations/render.sh              # docs/assets/widgets.<lang>.png
node .github/scripts/release.mjs next     # the version the next release would get
```

Without devices: the made-up ReefBeat devices of the tests
(`test/helpers/reefbeat.js`) answer like real ones on 127.0.0.1, one HTTP
server each (ReefATO+, ReefDose 4, ReefLED G1 and G2, ReefMat, ReefRun,
ReefWave and its 503 quirk, an unsupported ReefControl).

## Architecture

```
index.js                SDK wiring only (new GladysIntegration + createApp)
src/app.js              every handler, registered before connect(); the
                        devices found (scan, typed addresses, /data), the
                        reading clock (refresh_seconds), transitions →
                        scene events, commands behind "Allow commands" and
                        the no-echo window, widgets, Test the connection
src/reefbeat-api.js     the HTTP client of one device: readings, commands,
                        one request at a time, the ReefWave 503 quirk;
                        addresses typed
src/reefbeat.js         the model: kinds (hw_type), model names, the
                        readings of each kind (ATO, dose, LED G1/G2, mat,
                        run, wave), readDevice (ReefDose heads every 5 min)
src/discovery.js        the SSDP answers (Red Sea-looking first), the probes
                        of /device-info (48 addresses, 8 at a time)
src/device.js           one Gladys device per ReefBeat device (mode,
                        maintenance, power + the features of its kind);
                        their states (numbers as `state`, texts as `text`)
src/events.js           scene trigger and action keys, dose bounds
src/widgets.js          aquarium and doser widgets
src/state.js            /data/state.json: devices found, low supplements
                        already announced
src/config.js           configuration (addresses, control, interval, language)
src/i18n.js             runtime texts, en / fr / de / es
gladys-assistant-integration.json   manifest
docs/{en,fr,de,es}.md   user documentation, re-hosted by the store
docs/illustrations/     generated widget images (render.sh, gen.mjs, render.js)
test/helpers/reefbeat.js   made-up ReefBeat devices served on 127.0.0.1
.github/scripts/release.mjs   version, changelog, bump (tested in test/)
```

## Rules

- **An aquarium is alive.** "Allow commands" is off by default; every command
  (switches, scene actions, the doser button) goes through `controlled()`,
  which refuses without it. The switches stay writable (read_only never
  resynchronizes on a created device). A manual dose only goes to a head that
  doses (`state: 'on'`), 0.1 to 500 ml.
- **No echo.** A device Gladys changed is not announced back for
  `OWN_COMMAND_MS` (2 min): a scene reacting to a mode and changing it would
  loop.
- **External ids are forever**, and so is every key users store: the devices
  `ext:<selector>:<kind>:<hwid lower-case, [^a-z0-9._-] → ->` (kind: `ato`,
  `dose`, `led`, `mat`, `run`, `wave`), the feature keys (`mode`,
  `maintenance`, `power`, `volume_left`, `head-<n>-container`,
  `pump-<p>-speed`…), feature `category` / `type` / `unit` / `min` / `max` /
  `step`, the keys of `config_schema`, `actions`, the widgets and their
  settings (`device`), the widget button (`dose`), the scene triggers
  (fields, options, variables) and scene actions (fields).
  `test/structure.test.js` compares them to
  `test/fixtures/discovery.baseline.json`: never update the baseline to make a
  test pass without a documented migration.
- **Texts are `text` states**: `publishChangedStates` takes a number as
  `state` and a text as `text`; the mode and the levels are published in the
  configured language.
- **`should_poll` stays false**: the integration reads the devices with its
  own clock (`refresh_seconds`, 15 to 300 s), all devices in parallel;
  `publishChangedStates` drops the unchanged values; only the states of
  created devices are sent.
- **A low supplement** is announced once per head, kept in /data, until the
  head has more days than the stock alert again.
- **Gladys does not pass DEBUG / LOG_LEVEL to the container**: never tell a
  store user to set them; "Test the connection" is the diagnostic button.
- **The container rootfs is read-only.** Write only under `/data`.
- **Four languages.** Every user-facing text (manifest, runtime messages in
  `src/i18n.js`, `docs/*.md`, README) exists in English, French, German and
  Spanish. `test/i18n.test.js` checks it.
- **Widget budget**: 8 components, 6 tiles, 1 status, 1 card-list, 1 button.
- **Widget images.** After any change to the content of a widget, run
  `docs/illustrations/render.sh` again and look at the four PNG files.
- **No copied code nor data.** The protocol facts come from
  ha-reefbeat-component and its published device answers; the test devices
  hold invented values.
- **Versions belong to the Release workflow**: never edit `version` in
  `package.json`, the lockfile or the manifest, nor the `docker_image` tag.
  The version stays below 1.0.0 until the maintainer runs the Release workflow
  with `release-as: 1.0.0`.
- **Changelog.** Never edit CHANGELOG.md by hand, it is generated at the
  release. Write the PR title as the line the user will read.
- **Commits and PR titles** follow Conventional Commits, in English: `feat` ->
  minor, `fix` / `perf` -> patch, `!` or `BREAKING CHANGE:` -> major (minor
  below 1.0.0); `docs`, `chore`, `ci`, `test`, `style`, `refactor`, `build`
  release nothing.
- **Manifest.** Texts are objects `{ "en", "fr", "de", "es" }`; the catalog
  `description` holds 10 to 100 characters per language; the file stays under
  100 KB. `>=5.3.0`; no `countries`; one permission, `network_discovery`
  SSDP `ssdp:all`. Transport: `["local"]`.
- **CI smoke test.** `ci.yml` counts the features of a ReefATO+ (12) and a
  ReefWave (3), and their states (8), in the Docker image: update it with the
  features.
- **Forum drafts** (`.github/forum-*.md`) are never committed.
- **Style.** Prettier formats, ESLint catches mistakes. Comments explain why,
  in English. Tests never touch the network (the made-up devices stay on
  127.0.0.1).
