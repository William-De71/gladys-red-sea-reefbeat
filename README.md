# Gladys Red Sea ReefBeat

**English** · [Français](README.fr.md) · [Deutsch](README.de.md) · [Español](README.es.md)

[![License: Apache-2.0](https://img.shields.io/badge/license-Apache--2.0-blue.svg)](LICENSE)
[![Latest release](https://img.shields.io/github/v/release/William-De71/gladys-red-sea-reefbeat?sort=semver)](https://github.com/William-De71/gladys-red-sea-reefbeat/releases)
[![CI](https://img.shields.io/github/actions/workflow/status/William-De71/gladys-red-sea-reefbeat/release.yml?branch=main&label=CI)](https://github.com/William-De71/gladys-red-sea-reefbeat/actions/workflows/release.yml)
[![Gladys](https://img.shields.io/badge/Gladys-%E2%89%A5%205.3.0-2f6fb5)](https://gladysassistant.com)

![Red Sea ReefBeat for Gladys Assistant](cover.jpg)

[Gladys Assistant](https://gladysassistant.com) external integration for the **Red Sea ReefBeat** aquarium devices: ReefATO+, ReefDose, ReefLED, ReefMat, ReefRun and ReefWave in Gladys, on your local network and without the Red Sea cloud, with scenes that warn you of a leak, an empty reservoir or a supplement running low, and widgets for the reef.

User documentation: [English](docs/en.md) · [Français](docs/fr.md) · [Deutsch](docs/de.md) · [Español](docs/es.md).

Not affiliated with Red Sea. Written after the local web API of the devices as the open source Home Assistant integration [Elwinmage/ha-reefbeat-component](https://github.com/Elwinmage/ha-reefbeat-component) (MIT) documents it, with the answers of real devices it publishes (no code copied), and tested against made-up devices served over HTTP; not yet against real ReefBeat devices.

## Features

- **Local, no cloud**: Gladys asks each device over plain HTTP, like the ReefBeat app at home; no Red Sea account.
- **Found on their own**: an SSDP scan run by Gladys, or the IP addresses you type; a device that changes address is found again.
- **One Gladys device per ReefBeat device**: ReefATO+ (reservoir, fills, leak probe, temperature), ReefDose 2 / 4 (per head: supplement left, days left, doses), ReefLED (G1 channels or G2 intensity, moonlight, lamp temperature), ReefMat (roll left), ReefRun (pumps), ReefWave (mode); a maintenance and an on/off switch on each.
- **Commands are off by default**: an aquarium is alive; maintenance, on/off, automatic filling and advance, manual doses need a switch.
- **4 scene triggers**, **4 scene actions** and **2 dashboard widgets** (below), a **Test the connection** button.
- Four languages everywhere: English, French, German, Spanish.

## How it works

![Architecture: the integration container finds the ReefBeat devices through the SSDP scan of Gladys and reads them over HTTP on the local network (illustration)](docs/assets/architecture.svg)

```mermaid
flowchart LR
  G[(Gladys)] -- "REST /api/integration/v1/* + WebSocket" --> I[gladys-red-sea-reefbeat container]
  I -- "devices, changed states, scene events, widgets" --> G
  G -- "SSDP scan (ssdp:all), raw answers" --> I
  I -- "GET /device-info, /dashboard, /mode (every 30 s)" --> R[ReefBeat devices]
  I -- "POST /maintenance, /off, /head/n/manual, /advance, /resume; PUT /configuration" --> R
  S[(/data/state.json)] -- "devices found, low supplements announced" --> I
```

From a reading to a command:

```mermaid
sequenceDiagram
  participant U as User
  participant G as Gladys
  participant I as Integration
  participant R as ReefDose
  U->>G: Discover, scan
  G->>I: scan request
  I->>G: scanNetwork('ssdp')
  G-->>I: answering addresses
  I->>R: GET /device-info
  R-->>I: hw_type reef-dosing, hwid
  I->>G: discovered devices
  U->>G: add the ReefDose
  I->>R: GET /dashboard, /mode (every 30 s)
  I->>G: changed states
  R-->>I: head 2: 2 days left
  I->>G: event supplement_low
  G->>I: scene action manual_dose (head 2, 5 ml)
  I->>R: POST /head/2/manual
```

### Transport

Local only: plain HTTP to each device on your network. The devices are found by an SSDP search that Gladys runs for the integration (the container cannot reach multicast). No data leaves your network.

## Devices and features

| Device          | Feature                                          | Category / type                                      | Unit       |
| --------------- | ------------------------------------------------ | ---------------------------------------------------- | ---------- |
| All             | Mode                                             | `text` / `text`                                      | —          |
| All             | Maintenance, Running                             | `switch` / binary                                    | —          |
| ReefATO+        | Reservoir left, topped off today                 | `volume-sensor` / integer                            | ml         |
| ReefATO+        | Days of reservoir left                           | `duration` / integer                                 | days       |
| ReefATO+        | Fills today, fills in total                      | `counter-sensor` / integer                           | —          |
| ReefATO+        | Water level                                      | `text` / `text`                                      | —          |
| ReefATO+        | Leak probe                                       | `leak-sensor` / binary                               | —          |
| ReefATO+        | Temperature                                      | `temperature-sensor` / decimal                       | °C         |
| ReefATO+        | Automatic filling                                | `switch` / binary                                    | —          |
| ReefDose (head) | Container left, daily dose, dosed today          | `volume-sensor` / decimal                            | ml         |
| ReefDose (head) | Days left                                        | `duration` / integer                                 | days       |
| ReefLED         | White, blue (G1) or intensity (G2), moonlight    | `light` / brightness (read only)                     | %          |
| ReefLED         | Lamp temperature                                 | `device-temperature-sensor` / decimal                | °C         |
| ReefMat         | Roll left                                        | `distance-sensor` / decimal                          | m          |
| ReefMat         | Days of roll left, roll level, automatic advance | `duration`, `text`, `switch`                         | days, —, — |
| ReefRun (pump)  | Speed, temperature, state                        | `fan` / percent, `device-temperature-sensor`, `text` | %, °C, —   |

## Scene triggers, actions and widgets

![Generated illustration of the two widgets: the reef aquarium with its tiles and the mode of each device, and the ReefDose heads with the manual dose button — not a screenshot](docs/assets/widgets.en.png)

| Kind    | Key                  | Use                                                            |
| ------- | -------------------- | -------------------------------------------------------------- |
| Trigger | `mode_changed`       | Maintenance, feeding, emergency, ATO empty, end of roll, auto… |
| Trigger | `leak_changed`       | The leak probe of a ReefATO+ gets wet or dry                   |
| Trigger | `supplement_low`     | A ReefDose head reaches the stock alert of the doser           |
| Trigger | `connection_changed` | A device silent for 90 s (lost) or back                        |
| Action  | `manual_dose`        | Dose 0.1 to 500 ml on a head (commands allowed)                |
| Action  | `mat_advance`        | Advance the ReefMat fleece                                     |
| Action  | `ato_resume`         | Restart the ReefATO+ after an empty reservoir                  |
| Action  | `led_resume_program` | ReefLED back to its program                                    |
| Widget  | `aquarium`           | Reservoir, lowest supplement, roll, the mode of each device    |
| Widget  | `doser`              | The heads of a ReefDose, Manual dose button                    |

Examples: when the leak probe of the ATO gets wet → send a message and turn on a light; when a supplement runs low → add it to the shopping list; every Sunday at 10:00 → maintenance on for every device, off an hour later.

## Requirements

- Gladys Assistant **5.3.0** or later (older instances cannot install it).
- ReefBeat devices set up in the ReefBeat app, on the same network as Gladys, with fixed IP addresses.
- ReefControl and ReefPower are not supported yet.

## Installation

- **From the store**: Integrations → Red Sea ReefBeat → Install, and accept the network discovery.
- **From the repository URL**: Integrations → external integration → `https://github.com/William-De71/gladys-red-sea-reefbeat`.
- **Developer mode**: run `npm start` with the variables given by Gladys (see Development).

## Configuration

| Field or button       | Default   | Meaning                                                         |
| --------------------- | --------- | --------------------------------------------------------------- |
| IP addresses          | —         | Optional: `192.168.1.40, 192.168.1.41` when the scan misses one |
| Allow commands        | no        | Maintenance, on/off, settings and doses from Gladys             |
| Reading interval      | 30 s      | 15 to 300 seconds                                               |
| Language of the texts | automatic | Feature names and modes                                         |
| Test the connection   | —         | Scans, reads each device, shows the commands state              |

## Usage

1. Install the integration and accept its network discovery, then press **Test the connection**.
2. **Discover**, scan, then add your ReefBeat devices.
3. Add the **Reef aquarium** and **ReefDose** widgets to a dashboard.
4. Write your scenes: a leak, an empty reservoir, a supplement running low, a maintenance routine.

## Development

```bash
npm install
npm test                       # node --test, made-up devices on 127.0.0.1 only
npm run lint                   # ESLint
npm run format:check           # Prettier
npx github:GladysAssistant/integration-store . --skip-image-check
scripts/build-cover.sh         # cover.jpg from docs/assets/cover.svg
docs/illustrations/render.sh   # docs/assets/widgets.<lang>.png
```

Locally, the SDK reads `GLADYS_HOST_API_URL`, `GLADYS_INTEGRATION_TOKEN` and `GLADYS_INTEGRATION_SELECTOR` (given by Gladys in developer mode), and the integration reads `TZ` (first guess of the language). `DEBUG=gladys-integration-sdk` shows the SDK logs.

The tests run made-up ReefBeat devices on 127.0.0.1 (one HTTP server each: ReefATO+, ReefDose 4, ReefLED G1 and G2, ReefMat, ReefRun, ReefWave with its 503 quirk, an unsupported ReefControl): the HTTP client, the model of every kind, the devices (fields Discovery requires, category / type pairs, units, states), the SSDP answers, the widgets (`validateWidgetContent`), the manifest, the four languages, the release script, and the whole integration against the fake Gladys of the SDK (triggers, commands and their switch, no echo, a lost device, a restart). `test/structure.test.js` freezes every key users store.

## Release process

![Release pipeline (illustration)](docs/assets/release-pipeline.svg)

Every merge on `main` runs the CI, then computes the version from the [Conventional Commits](https://www.conventionalcommits.org/) since the last tag: `feat` → minor, `fix` / `perf` → patch, `!` or `BREAKING CHANGE` → major (a minor below 1.0.0); `docs`, `chore`, `ci`, `test`, `style`, `refactor`, `build` alone publish nothing. The changelog section is generated, the tag pushed, the multi-architecture image built, then `main` receives the release commit, the GitHub Release is created and a last job checks the public image, the store validator and the topic.

- The pull request title becomes the squash commit, then the changelog line: write it in English, for the user (`pr-title.yml` checks it). Never edit `CHANGELOG.md` by hand.
- 1.0.0 is a decision: Actions → Release → Run workflow with `release-as: 1.0.0`. `dry-run` shows the version and the notes without publishing.
- **Protected branch**: rulesets require a pull request on `main` and lock the `v*` tags; only the maintainer and deploy keys get through. The release pushes with the deploy key of the `release` environment (secret `RELEASE_DEPLOY_KEY`, `main` only): a run from another branch never gets it. `build.yml` and `github-release.yml` do not start on a tag: the release calls them, or run them by hand (Actions → Run workflow, with `version` for the image) to finish a release.
- After the first release, make the `ghcr.io` package public (Package settings → Change visibility), or Gladys cannot pull it.

## Troubleshooting

See [docs/en.md](docs/en.md#troubleshooting). Report issues with the versions of Gladys and of the integration, the models and firmware of the devices, the result of "Test the connection" and the logs of the integration.

## Contributing

Issues and pull requests are welcome. Run `npm run format:check && npm run lint && npm test` before opening a pull request, and keep every external id and stored key unchanged (see [CLAUDE.md](CLAUDE.md)). Captures of the answers of a ReefControl or a ReefPower are welcome to support them.

## Security

See [SECURITY.md](SECURITY.md): report vulnerabilities privately. The ReefBeat devices serve their local API in plain HTTP and without a password, on your network: anyone on it can drive them, with or without Gladys. Keep them on your local network and never open their port to the Internet. Commands from Gladys are off by default.

## Screenshots to come

The images above are illustrations, not screenshots. Real screenshots will go in `docs/assets/screenshots/` (PNG, 1280 × 800): `configuration.png` (addresses, the commands switch and "Test the connection"), `discovery.png` (the ReefBeat devices found), `device.png` (the features of a ReefDose), `scene.png` (a scene on the leak probe).

## License

[Apache License 2.0](LICENSE) — see also [NOTICE](NOTICE). Red Sea, ReefBeat, ReefATO, ReefDose, ReefLED, ReefMat, ReefRun and ReefWave are trademarks of Red Sea, named here only to say which devices the integration works with. Thanks to the Gladys documentation and SDK, and to the authors of ha-reefbeat-component.
