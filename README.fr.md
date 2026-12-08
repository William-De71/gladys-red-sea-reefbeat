# Gladys Red Sea ReefBeat

[English](README.md) · **Français** · [Deutsch](README.de.md) · [Español](README.es.md)

[![Licence : Apache-2.0](https://img.shields.io/badge/licence-Apache--2.0-blue.svg)](LICENSE)
[![Dernière version](https://img.shields.io/github/v/release/William-De71/gladys-red-sea-reefbeat?sort=semver)](https://github.com/William-De71/gladys-red-sea-reefbeat/releases)
[![CI](https://img.shields.io/github/actions/workflow/status/William-De71/gladys-red-sea-reefbeat/release.yml?branch=main&label=CI)](https://github.com/William-De71/gladys-red-sea-reefbeat/actions/workflows/release.yml)
[![Gladys](https://img.shields.io/badge/Gladys-%E2%89%A5%205.3.0-2f6fb5)](https://gladysassistant.com)

![Red Sea ReefBeat pour Gladys Assistant](cover.jpg)

Intégration externe de [Gladys Assistant](https://gladysassistant.com) pour les appareils d’aquarium **Red Sea ReefBeat** : ReefATO+, ReefDose, ReefLED, ReefMat, ReefRun et ReefWave dans Gladys, sur votre réseau local et sans le cloud Red Sea, avec des scènes qui vous préviennent d’une fuite, d’un réservoir vide ou d’un supplément bientôt épuisé, et des widgets pour le bac.

Documentation utilisateur : [English](docs/en.md) · [Français](docs/fr.md) · [Deutsch](docs/de.md) · [Español](docs/es.md).

Non affiliée à Red Sea. Écrite d’après l’API web locale des appareils telle que la décrit l’intégration Home Assistant libre [Elwinmage/ha-reefbeat-component](https://github.com/Elwinmage/ha-reefbeat-component) (MIT), avec les réponses de vrais appareils qu’elle publie (aucun code copié), et testée contre de faux appareils servis en HTTP ; pas encore contre de vrais appareils ReefBeat.

## Fonctionnalités

- **Local, sans cloud** : Gladys interroge chaque appareil en HTTP simple, comme l’appli ReefBeat à la maison ; aucun compte Red Sea.
- **Trouvés tout seuls** : une recherche SSDP lancée par Gladys, ou les adresses IP que vous saisissez ; un appareil qui change d’adresse est retrouvé.
- **Un appareil Gladys par appareil ReefBeat** : ReefATO+ (réservoir, remplissages, sonde de fuite, température), ReefDose 2 / 4 (par tête : reste de supplément, jours restants, doses), ReefLED (canaux G1 ou intensité G2, clair de lune, température de la rampe), ReefMat (reste du rouleau), ReefRun (pompes), ReefWave (mode) ; un interrupteur de maintenance et un de marche/arrêt sur chacun.
- **Commandes désactivées par défaut** : un aquarium est vivant ; maintenance, marche/arrêt, remplissage et avance automatiques, doses manuelles demandent un interrupteur.
- **4 déclencheurs de scène**, **4 actions de scène** et **2 widgets** (ci-dessous), un bouton **Tester la connexion**.
- Quatre langues partout : anglais, français, allemand, espagnol.

## Fonctionnement

![Architecture : le conteneur de l’intégration trouve les appareils ReefBeat par la recherche SSDP de Gladys et les lit en HTTP sur le réseau local (illustration)](docs/assets/architecture.svg)

```mermaid
flowchart LR
  G[(Gladys)] -- "REST /api/integration/v1/* + WebSocket" --> I[conteneur gladys-red-sea-reefbeat]
  I -- "appareils, états modifiés, événements de scène, widgets" --> G
  G -- "recherche SSDP (ssdp:all), réponses brutes" --> I
  I -- "GET /device-info, /dashboard, /mode (toutes les 30 s)" --> R[Appareils ReefBeat]
  I -- "POST /maintenance, /off, /head/n/manual, /advance, /resume ; PUT /configuration" --> R
  S[(/data/state.json)] -- "appareils trouvés, suppléments bas annoncés" --> I
```

D’une lecture à une commande :

```mermaid
sequenceDiagram
  participant U as Utilisateur
  participant G as Gladys
  participant I as Intégration
  participant R as ReefDose
  U->>G: Découverte, recherche
  G->>I: demande de recherche
  I->>G: scanNetwork('ssdp')
  G-->>I: adresses qui répondent
  I->>R: GET /device-info
  R-->>I: hw_type reef-dosing, hwid
  I->>G: appareils découverts
  U->>G: ajoute la ReefDose
  I->>R: GET /dashboard, /mode (toutes les 30 s)
  I->>G: états modifiés
  R-->>I: tête 2 : 2 jours restants
  I->>G: événement supplement_low
  G->>I: action de scène manual_dose (tête 2, 5 ml)
  I->>R: POST /head/2/manual
```

### Transport

Local uniquement : HTTP simple vers chaque appareil de votre réseau. Les appareils sont trouvés par une recherche SSDP que Gladys lance pour l’intégration (le conteneur n’atteint pas le multicast). Aucune donnée ne sort de votre réseau.

## Appareils et fonctionnalités

| Appareil        | Fonctionnalité                                         | Catégorie / type                                         | Unité       |
| --------------- | ------------------------------------------------------ | -------------------------------------------------------- | ----------- |
| Tous            | Mode                                                   | `text` / `text`                                          | —           |
| Tous            | Maintenance, En marche                                 | `switch` / binaire                                       | —           |
| ReefATO+        | Reste du réservoir, appoint du jour                    | `volume-sensor` / entier                                 | ml          |
| ReefATO+        | Jours de réservoir restants                            | `duration` / entier                                      | jours       |
| ReefATO+        | Remplissages du jour, au total                         | `counter-sensor` / entier                                | —           |
| ReefATO+        | Niveau d’eau                                           | `text` / `text`                                          | —           |
| ReefATO+        | Sonde de fuite                                         | `leak-sensor` / binaire                                  | —           |
| ReefATO+        | Température                                            | `temperature-sensor` / décimal                           | °C          |
| ReefATO+        | Remplissage automatique                                | `switch` / binaire                                       | —           |
| ReefDose (tête) | Reste du récipient, dose quotidienne, dosé aujourd’hui | `volume-sensor` / décimal                                | ml          |
| ReefDose (tête) | Jours restants                                         | `duration` / entier                                      | jours       |
| ReefLED         | Blanc, bleu (G1) ou intensité (G2), clair de lune      | `light` / luminosité (lecture seule)                     | %           |
| ReefLED         | Température de la rampe                                | `device-temperature-sensor` / décimal                    | °C          |
| ReefMat         | Reste du rouleau                                       | `distance-sensor` / décimal                              | m           |
| ReefMat         | Jours de rouleau restants, niveau, avance automatique  | `duration`, `text`, `switch`                             | jours, —, — |
| ReefRun (pompe) | Vitesse, température, état                             | `fan` / pourcentage, `device-temperature-sensor`, `text` | %, °C, —    |

## Déclencheurs, actions de scène et widgets

![Illustration générée des deux widgets : l’aquarium récifal avec ses tuiles et le mode de chaque appareil, et les têtes de la ReefDose avec le bouton de dose manuelle — pas une capture d’écran](docs/assets/widgets.fr.png)

| Type        | Clé                  | Usage                                                                     |
| ----------- | -------------------- | ------------------------------------------------------------------------- |
| Déclencheur | `mode_changed`       | Maintenance, nourrissage, urgence, osmolateur vide, fin de rouleau, auto… |
| Déclencheur | `leak_changed`       | La sonde de fuite d’un ReefATO+ devient mouillée ou sèche                 |
| Déclencheur | `supplement_low`     | Une tête de ReefDose atteint l’alerte de stock de la doseuse              |
| Déclencheur | `connection_changed` | Un appareil muet depuis 90 s (perdu) ou revenu                            |
| Action      | `manual_dose`        | Doser 0,1 à 500 ml sur une tête (commandes autorisées)                    |
| Action      | `mat_advance`        | Avancer le rouleau ReefMat                                                |
| Action      | `ato_resume`         | Relancer le ReefATO+ après un réservoir vide                              |
| Action      | `led_resume_program` | ReefLED : revenir à son programme                                         |
| Widget      | `aquarium`           | Réservoir, supplément le plus bas, rouleau, mode de chaque appareil       |
| Widget      | `doser`              | Les têtes d’une ReefDose, bouton Dose manuelle                            |

Exemples : quand la sonde de fuite de l’osmolateur est mouillée → envoyer un message et allumer une lumière ; quand un supplément s’épuise → l’ajouter à la liste de courses ; chaque dimanche à 10 h → maintenance de tous les appareils, coupée une heure plus tard.

## Prérequis

- Gladys Assistant **5.3.0** ou plus récent (les instances plus anciennes ne peuvent pas l’installer).
- Des appareils ReefBeat installés dans l’appli ReefBeat, sur le même réseau que Gladys, avec des adresses IP fixes.
- ReefControl et ReefPower ne sont pas encore pris en charge.

## Installation

- **Depuis le store** : Intégrations → Red Sea ReefBeat → Installer, et acceptez la découverte réseau.
- **Depuis l’URL du dépôt** : Intégrations → intégration externe → `https://github.com/William-De71/gladys-red-sea-reefbeat`.
- **Mode développeur** : lancez `npm start` avec les variables données par Gladys (voir Développement).

## Configuration

| Champ ou bouton         | Défaut      | Rôle                                                                   |
| ----------------------- | ----------- | ---------------------------------------------------------------------- |
| Adresses IP             | —           | Facultatif : `192.168.1.40, 192.168.1.41` si la recherche en oublie un |
| Autoriser les commandes | non         | Maintenance, marche/arrêt, réglages et doses depuis Gladys             |
| Intervalle de lecture   | 30 s        | 15 à 300 secondes                                                      |
| Langue des textes       | automatique | Noms des fonctionnalités et modes                                      |
| Tester la connexion     | —           | Cherche, lit chaque appareil, montre l’état des commandes              |

## Utilisation

1. Installez l’intégration et acceptez sa découverte réseau, puis appuyez sur **Tester la connexion**.
2. **Découverte**, lancez une recherche, puis ajoutez vos appareils ReefBeat.
3. Ajoutez les widgets **Aquarium récifal** et **ReefDose** à un tableau de bord.
4. Écrivez vos scènes : une fuite, un réservoir vide, un supplément bientôt épuisé, une routine de maintenance.

## Développement

```bash
npm install
npm test                       # node --test, de faux appareils sur 127.0.0.1 seulement
npm run lint                   # ESLint
npm run format:check           # Prettier
npx github:GladysAssistant/integration-store . --skip-image-check
scripts/build-cover.sh         # cover.jpg depuis docs/assets/cover.svg
docs/illustrations/render.sh   # docs/assets/widgets.<langue>.png
```

En local, le SDK lit `GLADYS_HOST_API_URL`, `GLADYS_INTEGRATION_TOKEN` et `GLADYS_INTEGRATION_SELECTOR` (donnés par Gladys en mode développeur), et l’intégration lit `TZ` (première estimation de la langue). `DEBUG=gladys-integration-sdk` affiche les journaux du SDK.

Les tests font tourner de faux appareils ReefBeat sur 127.0.0.1 (un serveur HTTP chacun : ReefATO+, ReefDose 4, ReefLED G1 et G2, ReefMat, ReefRun, ReefWave avec sa bizarrerie 503, un ReefControl non pris en charge) : le client HTTP, le modèle de chaque type, les appareils (champs exigés par la découverte, couples catégorie / type, unités, états), les réponses SSDP, les widgets (`validateWidgetContent`), le manifeste, les quatre langues, le script de release, et toute l’intégration contre le faux Gladys du SDK (déclencheurs, commandes et leur interrupteur, pas d’écho, un appareil perdu, un redémarrage). `test/structure.test.js` fige chaque clé stockée par les utilisateurs.

## Processus de release

![Pipeline de release (illustration)](docs/assets/release-pipeline.svg)

Chaque fusion sur `main` lance la CI, puis calcule la version d’après les [Conventional Commits](https://www.conventionalcommits.org/) depuis le dernier tag : `feat` → mineure, `fix` / `perf` → correctif, `!` ou `BREAKING CHANGE` → majeure (une mineure avant 1.0.0) ; `docs`, `chore`, `ci`, `test`, `style`, `refactor`, `build` seuls ne publient rien. La section du changelog est générée, le tag poussé, l’image multi-architecture construite, puis `main` reçoit le commit de release, la GitHub Release est créée et un dernier job vérifie l’image publique, le validateur du store et le topic.

- Le titre de la pull request devient le commit squash, puis la ligne du changelog : écrivez-le en anglais, pour l’utilisateur (`pr-title.yml` le vérifie). N’éditez jamais `CHANGELOG.md` à la main.
- La 1.0.0 est une décision : Actions → Release → Run workflow avec `release-as: 1.0.0`. `dry-run` affiche la version et les notes sans rien publier.
- **Branche protégée** : des rulesets exigent une pull request sur `main` et verrouillent les tags `v*` ; seuls le mainteneur et les deploy keys passent. La release pousse avec la deploy key de l’environnement `release` (secret `RELEASE_DEPLOY_KEY`, `main` seulement) : un run depuis une autre branche ne l’obtient jamais. `build.yml` et `github-release.yml` ne démarrent pas sur un tag : la release les appelle, ou lancez-les à la main (Actions → Run workflow, avec `version` pour l’image) pour finir une release.
- Après la première release, rendez public le paquet `ghcr.io` (Package settings → Change visibility), sinon Gladys ne peut pas le télécharger.

## Dépannage

Voir [docs/fr.md](docs/fr.md#dépannage). Signalez les problèmes avec les versions de Gladys et de l’intégration, les modèles et firmwares des appareils, le résultat de « Tester la connexion » et les journaux de l’intégration.

## Contribuer

Les issues et pull requests sont les bienvenues. Lancez `npm run format:check && npm run lint && npm test` avant d’ouvrir une pull request, et gardez inchangés chaque external id et chaque clé stockée (voir [CLAUDE.md](CLAUDE.md)). Des captures des réponses d’un ReefControl ou d’un ReefPower sont les bienvenues pour les prendre en charge.

## Sécurité

Voir [SECURITY.md](SECURITY.md) : signalez les failles en privé. Les appareils ReefBeat servent leur API locale en HTTP simple et sans mot de passe, sur votre réseau : n’importe qui dessus peut les piloter, avec ou sans Gladys. Gardez-les sur votre réseau local et n’ouvrez jamais leur port sur Internet. Les commandes depuis Gladys sont désactivées par défaut.

## Captures à venir

Les images ci-dessus sont des illustrations, pas des captures d’écran. Les vraies captures iront dans `docs/assets/screenshots/` (PNG, 1280 × 800) : `configuration.png` (adresses, interrupteur des commandes et « Tester la connexion »), `discovery.png` (les appareils ReefBeat trouvés), `device.png` (les fonctionnalités d’une ReefDose), `scene.png` (une scène sur la sonde de fuite).

## Licence

[Licence Apache 2.0](LICENSE) — voir aussi [NOTICE](NOTICE). Red Sea, ReefBeat, ReefATO, ReefDose, ReefLED, ReefMat, ReefRun et ReefWave sont des marques de Red Sea, citées ici seulement pour dire avec quels appareils l’intégration fonctionne. Merci à la documentation et au SDK de Gladys, et aux auteurs de ha-reefbeat-component.
