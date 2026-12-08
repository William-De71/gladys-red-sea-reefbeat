# Changelog

All notable changes to this integration are documented in this file. The format
follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions
follow [Semantic Versioning](https://semver.org/). This file is generated at
each release from the Conventional Commits: do not edit it by hand.

## [0.1.0] - 2026-12-08

### Added

- Red Sea ReefBeat aquarium devices on your local network, with no cloud: found by the SSDP scan of Gladys or by the IP addresses typed, read every 30 s; a "Test the connection" button.
- ReefATO+: reservoir left and its days, topped off today, fills today and in total, water level, leak probe, temperature, automatic filling.
- ReefDose 2 and 4: per head, supplement left in the container, days left, daily dose and dosed today.
- ReefLED (G1 white and blue channels, G2 intensity), moonlight and lamp temperature; ReefMat roll left, its days and level, automatic advance; ReefRun pump speed, temperature and state; ReefWave mode.
- On every device: its mode, a maintenance switch and an on/off switch.
- Commands are off by default: "Allow commands" in the configuration.
- Scene triggers: mode changed (maintenance, feeding, emergency, empty ATO reservoir, end of the ReefMat roll…), ATO leak probe wet or dry, supplement running low, device lost or back.
- Scene actions: manual dose, advance the ReefMat fleece, restart the ReefATO+ after an empty reservoir, ReefLED back to its program.
- Dashboard widgets: the reef aquarium at a glance and the ReefDose heads, with a manual dose button.
- English, French, German and Spanish everywhere: settings, devices, widgets, scenes and documentation.

[0.1.0]: https://github.com/William-De71/gladys-red-sea-reefbeat/releases/tag/v0.1.0
