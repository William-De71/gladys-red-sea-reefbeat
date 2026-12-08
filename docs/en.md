# Red Sea ReefBeat

## Overview

This integration brings your **Red Sea ReefBeat** aquarium devices into Gladys, on your local network: **ReefATO+** (top-off), **ReefDose 2 and 4** (dosers), **ReefLED** (G1 and G2 lamps), **ReefMat** (fleece roll filter), **ReefRun** (return pump and skimmer) and **ReefWave** (wave pumps).

Typical uses: get a notification when the leak probe of the ATO gets wet, when the ATO reservoir is empty or a supplement of the doser runs low; dose a supplement from a scene; put every device in maintenance mode with one scene while you work in the tank; keep the history of the reservoir, the doses and the roll in Gladys.

Everything stays on your network: Gladys talks to each device directly, as the ReefBeat app does at home. The Red Sea cloud is not used, and no account is needed.

## Prerequisites

- Gladys Assistant 5.3.0 or later.
- ReefBeat devices set up in the ReefBeat app and connected to the same network as Gladys. Give them fixed IP addresses in your router.
- ReefControl and ReefPower are not supported yet: "Test the connection" lists them.

## Configuration

1. Install the integration and accept its **network discovery** (an SSDP search, run by Gladys on your network).
2. **IP addresses** (optional): leave empty if the scan finds your devices. Otherwise type their IP addresses, separated by commas, for example `192.168.1.40, 192.168.1.41` (devices on another subnet, a network that filters discovery).
3. **Allow commands**: off by default. An aquarium keeps living things alive: until you turn this on, Gladys only reads your devices. Then maintenance, on/off, automatic filling and advance, manual doses and the LED program can be driven from devices, scenes and widgets.
4. **Reading interval**: how often Gladys reads the devices, 30 seconds by default (15 to 300).
5. Press **Test the connection**: it looks for the devices, reads each one and says whether commands are allowed.

## Usage

### Devices

Open **Discover** and run a scan: one Gladys device per ReefBeat device, named after its model and the end of its serial number (rename it as you like). Each one has its **Mode** (automatic, maintenance, off, feeding, emergency, reservoir empty, end of roll…), a **Maintenance** switch and a **Running** switch (off stops the device).

| Device   | Gladys features                                                                                                                                                |
| -------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| ReefATO+ | Reservoir left (ml), days of reservoir left, topped off today (ml), fills today and in total, water level, leak probe, temperature, automatic filling (switch) |
| ReefDose | Per head: supplement left in the container (ml), days left, daily dose (ml), dosed today (ml)                                                                  |
| ReefLED  | White and blue channels (G1: 50, 90, 160) or intensity (G2: 60, 115, 170), moonlight (%), lamp temperature                                                     |
| ReefMat  | Roll left (m), days of roll left, roll level, automatic advance (switch)                                                                                       |
| ReefRun  | Per pump: speed (%), temperature, state                                                                                                                        |
| ReefWave | Mode, maintenance and running only (its wave schedule lives in the Red Sea cloud)                                                                              |

### Dashboard widgets

![Generated illustration of the two widgets: the reef aquarium with its tiles and the mode of each device, and the ReefDose heads with the manual dose button — not a screenshot](https://raw.githubusercontent.com/William-De71/gladys-red-sea-reefbeat/main/docs/assets/widgets.en.png)

- **Reef aquarium**: tiles for what runs out (ATO reservoir and its days left, the supplement that runs out first, the ReefMat roll and its days left), then one row per device with its mode; a leak or a silent device in red.
- **ReefDose**: the heads of a doser (the one of the widget setting, the first one when empty): supplement, ml a day and today, ml left, days left as a badge; with commands allowed, a **Manual dose** button that asks the head and the volume.

### Scenes

Triggers:

- **Mode changed**: a device enters maintenance, feeding or emergency, the ATO reservoir is empty, the ReefMat roll ends, a device goes back to automatic… (not for a change Gladys made). Filter by device and by new mode.
- **Leak probe**: the leak probe of a ReefATO+ gets wet, or dry again.
- **Supplement running low**: a head has as few days left as the stock alert of the doser (2 days by default); once, until the container is refilled.
- **Device lost or back**: a device stops answering for 90 seconds at least, or answers again.

Actions (commands must be allowed): **Manual dose** (doser, head, 0.1 to 500 ml), **Advance the ReefMat fleece**, **Restart the ReefATO+ after an empty reservoir**, **ReefLED back to its program**.

A reading is a device value: use the usual "Device value" condition to compare it (reservoir below 2 000 ml, roll below 3 m…).

Examples:

- When the leak probe of the ATO gets wet → send a message to your phone and turn on the hall light.
- When a supplement runs low → add "{{triggerEvent.data.supplement}}" to your shopping list.
- Every Sunday at 10:00 → turn the maintenance switch of every device on, and off again an hour later.

### Transport

Local only: the integration asks each device in plain HTTP on your network (`/device-info`, `/dashboard`, `/mode`…), like the ReefBeat app on the same network. The devices are found by an SSDP search that Gladys runs for the integration. No data leaves your network.

## Troubleshooting

- **No device found**: check that Gladys and the devices are on the same network; type their IP addresses in the configuration; on a reinstall, accept the network discovery.
- **"does not answer"**: open `http://<address>/device-info` in a browser on the same network; give the device a fixed IP address in your router. A device whose address changed is found again by the next scan.
- **"Commands are off"**: turn on "Allow commands" in the configuration.
- **A value does not move**: some values are sent by the device only when its function is on (temperature probe of the ATO, leak probe).
- To report a problem: the versions of Gladys and of the integration, the result of "Test the connection" and the logs of the integration (Integrations → Red Sea ReefBeat).
