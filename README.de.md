# Gladys Red Sea ReefBeat

[English](README.md) · [Français](README.fr.md) · **Deutsch** · [Español](README.es.md)

[![Lizenz: Apache-2.0](https://img.shields.io/badge/Lizenz-Apache--2.0-blue.svg)](LICENSE)
[![Neueste Version](https://img.shields.io/github/v/release/William-De71/gladys-red-sea-reefbeat?sort=semver)](https://github.com/William-De71/gladys-red-sea-reefbeat/releases)
[![CI](https://img.shields.io/github/actions/workflow/status/William-De71/gladys-red-sea-reefbeat/release.yml?branch=main&label=CI)](https://github.com/William-De71/gladys-red-sea-reefbeat/actions/workflows/release.yml)
[![Gladys](https://img.shields.io/badge/Gladys-%E2%89%A5%205.3.0-2f6fb5)](https://gladysassistant.com)

![Red Sea ReefBeat für Gladys Assistant](cover.jpg)

Externe Integration von [Gladys Assistant](https://gladysassistant.com) für die **Red Sea ReefBeat** Aquariengeräte: ReefATO+, ReefDose, ReefLED, ReefMat, ReefRun und ReefWave in Gladys, im lokalen Netzwerk und ohne die Red-Sea-Cloud, mit Szenen, die dich vor einem Leck, einem leeren Behälter oder einem zur Neige gehenden Zusatz warnen, und Widgets für das Riff.

Benutzerdokumentation: [English](docs/en.md) · [Français](docs/fr.md) · [Deutsch](docs/de.md) · [Español](docs/es.md).

Nicht mit Red Sea verbunden. Geschrieben nach der lokalen Web-API der Geräte, wie sie die freie Home-Assistant-Integration [Elwinmage/ha-reefbeat-component](https://github.com/Elwinmage/ha-reefbeat-component) (MIT) beschreibt, mit den Antworten echter Geräte, die sie veröffentlicht (kein Code kopiert), und gegen nachgebildete, per HTTP bereitgestellte Geräte getestet; noch nicht gegen echte ReefBeat-Geräte.

## Funktionen

- **Lokal, ohne Cloud**: Gladys fragt jedes Gerät per einfachem HTTP ab, wie die ReefBeat-App zu Hause; kein Red-Sea-Konto.
- **Von selbst gefunden**: eine SSDP-Suche, die Gladys ausführt, oder die IP-Adressen, die du eingibst; ein Gerät mit neuer Adresse wird wiedergefunden.
- **Ein Gladys-Gerät pro ReefBeat-Gerät**: ReefATO+ (Behälter, Füllungen, Lecksensor, Temperatur), ReefDose 2 / 4 (pro Kopf: Restzusatz, Resttage, Dosen), ReefLED (G1-Kanäle oder G2-Intensität, Mondlicht, Lampentemperatur), ReefMat (Rest der Rolle), ReefRun (Pumpen), ReefWave (Modus); je ein Schalter für Wartung und für Ein/Aus.
- **Befehle standardmäßig aus**: ein Aquarium lebt; Wartung, Ein/Aus, automatisches Nachfüllen und Vorschub, manuelle Dosen brauchen einen Schalter.
- **4 Szenenauslöser**, **4 Szenenaktionen** und **2 Dashboard-Widgets** (unten), eine Taste **Verbindung testen**.
- Überall vier Sprachen: Englisch, Französisch, Deutsch, Spanisch.

## Funktionsweise

![Architektur: der Container der Integration findet die ReefBeat-Geräte über die SSDP-Suche von Gladys und liest sie per HTTP im lokalen Netzwerk (Illustration)](docs/assets/architecture.svg)

```mermaid
flowchart LR
  G[(Gladys)] -- "REST /api/integration/v1/* + WebSocket" --> I[Container gladys-red-sea-reefbeat]
  I -- "Geräte, geänderte Zustände, Szenenereignisse, Widgets" --> G
  G -- "SSDP-Suche (ssdp:all), Rohantworten" --> I
  I -- "GET /device-info, /dashboard, /mode (alle 30 s)" --> R[ReefBeat-Geräte]
  I -- "POST /maintenance, /off, /head/n/manual, /advance, /resume; PUT /configuration" --> R
  S[(/data/state.json)] -- "gefundene Geräte, gemeldete niedrige Zusätze" --> I
```

Von einem Messwert zu einem Befehl:

```mermaid
sequenceDiagram
  participant U as Benutzer
  participant G as Gladys
  participant I as Integration
  participant R as ReefDose
  U->>G: Erkennung, Suche
  G->>I: Suchanfrage
  I->>G: scanNetwork('ssdp')
  G-->>I: antwortende Adressen
  I->>R: GET /device-info
  R-->>I: hw_type reef-dosing, hwid
  I->>G: erkannte Geräte
  U->>G: fügt die ReefDose hinzu
  I->>R: GET /dashboard, /mode (alle 30 s)
  I->>G: geänderte Zustände
  R-->>I: Kopf 2: noch 2 Tage
  I->>G: Ereignis supplement_low
  G->>I: Szenenaktion manual_dose (Kopf 2, 5 ml)
  I->>R: POST /head/2/manual
```

### Transport

Nur lokal: einfaches HTTP zu jedem Gerät in deinem Netzwerk. Die Geräte werden über eine SSDP-Suche gefunden, die Gladys für die Integration ausführt (der Container erreicht kein Multicast). Keine Daten verlassen dein Netzwerk.

## Geräte und Funktionen

| Gerät           | Funktion                                                     | Kategorie / Typ                                      | Einheit    |
| --------------- | ------------------------------------------------------------ | ---------------------------------------------------- | ---------- |
| Alle            | Modus                                                        | `text` / `text`                                      | —          |
| Alle            | Wartung, In Betrieb                                          | `switch` / binär                                     | —          |
| ReefATO+        | Rest im Behälter, heute nachgefüllt                          | `volume-sensor` / ganzzahlig                         | ml         |
| ReefATO+        | Verbleibende Behältertage                                    | `duration` / ganzzahlig                              | Tage       |
| ReefATO+        | Füllungen heute, gesamt                                      | `counter-sensor` / ganzzahlig                        | —          |
| ReefATO+        | Wasserstand                                                  | `text` / `text`                                      | —          |
| ReefATO+        | Lecksensor                                                   | `leak-sensor` / binär                                | —          |
| ReefATO+        | Temperatur                                                   | `temperature-sensor` / dezimal                       | °C         |
| ReefATO+        | Automatisches Nachfüllen                                     | `switch` / binär                                     | —          |
| ReefDose (Kopf) | Rest im Behälter, Tagesdosis, heute dosiert                  | `volume-sensor` / dezimal                            | ml         |
| ReefDose (Kopf) | Resttage                                                     | `duration` / ganzzahlig                              | Tage       |
| ReefLED         | Weiß, Blau (G1) oder Intensität (G2), Mondlicht              | `light` / Helligkeit (nur lesen)                     | %          |
| ReefLED         | Lampentemperatur                                             | `device-temperature-sensor` / dezimal                | °C         |
| ReefMat         | Rest der Rolle                                               | `distance-sensor` / dezimal                          | m          |
| ReefMat         | Verbleibende Rollentage, Rollenstand, automatischer Vorschub | `duration`, `text`, `switch`                         | Tage, —, — |
| ReefRun (Pumpe) | Leistung, Temperatur, Zustand                                | `fan` / Prozent, `device-temperature-sensor`, `text` | %, °C, —   |

## Szenenauslöser, Aktionen und Widgets

![Generierte Illustration der zwei Widgets: das Riffaquarium mit seinen Kacheln und dem Modus jedes Geräts, und die Köpfe der ReefDose mit der Taste für eine manuelle Dosis — kein Screenshot](docs/assets/widgets.de.png)

| Art      | Schlüssel            | Verwendung                                                            |
| -------- | -------------------- | --------------------------------------------------------------------- |
| Auslöser | `mode_changed`       | Wartung, Fütterung, Notfall, Nachfüllbehälter leer, Rollenende, Auto… |
| Auslöser | `leak_changed`       | Der Lecksensor eines ReefATO+ wird nass oder trocken                  |
| Auslöser | `supplement_low`     | Ein Kopf der ReefDose erreicht die Vorratswarnung                     |
| Auslöser | `connection_changed` | Ein Gerät seit 90 s stumm (verloren) oder zurück                      |
| Aktion   | `manual_dose`        | 0,1 bis 500 ml mit einem Kopf dosieren (Befehle erlaubt)              |
| Aktion   | `mat_advance`        | Das ReefMat-Vlies vorschieben                                         |
| Aktion   | `ato_resume`         | Den ReefATO+ nach leerem Behälter neu starten                         |
| Aktion   | `led_resume_program` | ReefLED zurück zum Programm                                           |
| Widget   | `aquarium`           | Behälter, niedrigster Zusatz, Rolle, Modus jedes Geräts               |
| Widget   | `doser`              | Die Köpfe einer ReefDose, Taste Manuelle Dosis                        |

Beispiele: wenn der Lecksensor der Nachfüllanlage nass wird → eine Nachricht senden und ein Licht einschalten; wenn ein Zusatz zur Neige geht → ihn auf die Einkaufsliste setzen; jeden Sonntag um 10:00 → Wartung für alle Geräte, eine Stunde später wieder aus.

## Voraussetzungen

- Gladys Assistant **5.3.0** oder neuer (ältere Instanzen können sie nicht installieren).
- ReefBeat-Geräte, in der ReefBeat-App eingerichtet, im selben Netzwerk wie Gladys, mit festen IP-Adressen.
- ReefControl und ReefPower werden noch nicht unterstützt.

## Installation

- **Aus dem Store**: Integrationen → Red Sea ReefBeat → Installieren, und die Netzwerkerkennung erlauben.
- **Über die Repository-URL**: Integrationen → externe Integration → `https://github.com/William-De71/gladys-red-sea-reefbeat`.
- **Entwicklermodus**: `npm start` mit den von Gladys gelieferten Variablen starten (siehe Entwicklung).

## Konfiguration

| Feld oder Taste   | Standard    | Bedeutung                                                              |
| ----------------- | ----------- | ---------------------------------------------------------------------- |
| IP-Adressen       | —           | Optional: `192.168.1.40, 192.168.1.41`, wenn die Suche eines übersieht |
| Befehle erlauben  | nein        | Wartung, Ein/Aus, Einstellungen und Dosen aus Gladys                   |
| Leseintervall     | 30 s        | 15 bis 300 Sekunden                                                    |
| Sprache der Texte | automatisch | Namen der Funktionen und Modi                                          |
| Verbindung testen | —           | Sucht, liest jedes Gerät, zeigt den Zustand der Befehle                |

## Verwendung

1. Installiere die Integration und erlaube ihre Netzwerkerkennung, dann drücke **Verbindung testen**.
2. **Erkennung**, Suche starten, dann deine ReefBeat-Geräte hinzufügen.
3. Füge die Widgets **Riffaquarium** und **ReefDose** zu einem Dashboard hinzu.
4. Schreibe deine Szenen: ein Leck, ein leerer Behälter, ein zur Neige gehender Zusatz, eine Wartungsroutine.

## Entwicklung

```bash
npm install
npm test                       # node --test, nachgebildete Geräte nur auf 127.0.0.1
npm run lint                   # ESLint
npm run format:check           # Prettier
npx github:GladysAssistant/integration-store . --skip-image-check
scripts/build-cover.sh         # cover.jpg aus docs/assets/cover.svg
docs/illustrations/render.sh   # docs/assets/widgets.<Sprache>.png
```

Lokal liest das SDK `GLADYS_HOST_API_URL`, `GLADYS_INTEGRATION_TOKEN` und `GLADYS_INTEGRATION_SELECTOR` (von Gladys im Entwicklermodus geliefert), und die Integration liest `TZ` (erste Schätzung der Sprache). `DEBUG=gladys-integration-sdk` zeigt die Logs des SDK.

Die Tests lassen nachgebildete ReefBeat-Geräte auf 127.0.0.1 laufen (je ein HTTP-Server: ReefATO+, ReefDose 4, ReefLED G1 und G2, ReefMat, ReefRun, ReefWave mit ihrer 503-Eigenheit, ein nicht unterstützter ReefControl): den HTTP-Client, das Modell jeder Art, die Geräte (von der Erkennung verlangte Felder, Kategorie-/Typ-Paare, Einheiten, Zustände), die SSDP-Antworten, die Widgets (`validateWidgetContent`), das Manifest, die vier Sprachen, das Release-Skript und die ganze Integration gegen das Fake-Gladys des SDK (Auslöser, Befehle und ihr Schalter, kein Echo, ein verlorenes Gerät, ein Neustart). `test/structure.test.js` friert jeden von Benutzern gespeicherten Schlüssel ein.

## Release-Prozess

![Release-Pipeline (Illustration)](docs/assets/release-pipeline.svg)

Jeder Merge auf `main` startet die CI und berechnet dann die Version aus den [Conventional Commits](https://www.conventionalcommits.org/) seit dem letzten Tag: `feat` → Minor, `fix` / `perf` → Patch, `!` oder `BREAKING CHANGE` → Major (ein Minor vor 1.0.0); `docs`, `chore`, `ci`, `test`, `style`, `refactor`, `build` allein veröffentlichen nichts. Der Changelog-Abschnitt wird generiert, der Tag gepusht, das Multi-Architektur-Image gebaut, dann erhält `main` den Release-Commit, das GitHub Release wird erstellt und ein letzter Job prüft das öffentliche Image, den Store-Validator und das Topic.

- Der Titel des Pull Requests wird zum Squash-Commit und dann zur Changelog-Zeile: Schreibe ihn auf Englisch, für den Nutzer (`pr-title.yml` prüft ihn). Bearbeite `CHANGELOG.md` nie von Hand.
- 1.0.0 ist eine Entscheidung: Actions → Release → Run workflow mit `release-as: 1.0.0`. `dry-run` zeigt Version und Notizen, ohne zu veröffentlichen.
- **Geschützter Branch**: Rulesets verlangen einen Pull Request auf `main` und sperren die `v*`-Tags; nur der Maintainer und Deploy Keys kommen durch. Das Release pusht mit dem Deploy Key der Umgebung `release` (Secret `RELEASE_DEPLOY_KEY`, nur `main`): Ein Lauf von einem anderen Branch bekommt ihn nie. `build.yml` und `github-release.yml` starten nicht bei einem Tag: Das Release ruft sie auf, oder starte sie von Hand (Actions → Run workflow, mit `version` für das Image), um ein Release abzuschließen.
- Nach dem ersten Release das `ghcr.io`-Paket öffentlich machen (Package settings → Change visibility), sonst kann Gladys es nicht laden.

## Fehlerbehebung

Siehe [docs/de.md](docs/de.md#fehlerbehebung). Melde Probleme mit den Versionen von Gladys und der Integration, den Modellen und Firmwares der Geräte, dem Ergebnis von „Verbindung testen“ und den Logs der Integration.

## Mitwirken

Issues und Pull Requests sind willkommen. Führe `npm run format:check && npm run lint && npm test` aus, bevor du einen Pull Request öffnest, und lass jede External ID und jeden gespeicherten Schlüssel unverändert (siehe [CLAUDE.md](CLAUDE.md)). Mitschnitte der Antworten eines ReefControl oder ReefPower sind willkommen, um sie zu unterstützen.

## Sicherheit

Siehe [SECURITY.md](SECURITY.md): melde Schwachstellen vertraulich. Die ReefBeat-Geräte liefern ihre lokale API per einfachem HTTP und ohne Passwort in deinem Netzwerk: jeder darin kann sie steuern, mit oder ohne Gladys. Lass sie in deinem lokalen Netzwerk und öffne ihren Port nie zum Internet. Befehle von Gladys sind standardmäßig aus.

## Kommende Screenshots

Die Bilder oben sind Illustrationen, keine Screenshots. Echte Screenshots kommen in `docs/assets/screenshots/` (PNG, 1280 × 800): `configuration.png` (Adressen, der Befehlsschalter und „Verbindung testen“), `discovery.png` (die gefundenen ReefBeat-Geräte), `device.png` (die Funktionen einer ReefDose), `scene.png` (eine Szene auf dem Lecksensor).

## Lizenz

[Apache-Lizenz 2.0](LICENSE) — siehe auch [NOTICE](NOTICE). Red Sea, ReefBeat, ReefATO, ReefDose, ReefLED, ReefMat, ReefRun und ReefWave sind Marken von Red Sea und werden hier nur genannt, um zu sagen, mit welchen Geräten die Integration funktioniert. Danke an die Dokumentation und das SDK von Gladys und an die Autoren von ha-reefbeat-component.
