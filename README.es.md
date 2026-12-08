# Gladys Red Sea ReefBeat

[English](README.md) · [Français](README.fr.md) · [Deutsch](README.de.md) · **Español**

[![Licencia: Apache-2.0](https://img.shields.io/badge/licencia-Apache--2.0-blue.svg)](LICENSE)
[![Última versión](https://img.shields.io/github/v/release/William-De71/gladys-red-sea-reefbeat?sort=semver)](https://github.com/William-De71/gladys-red-sea-reefbeat/releases)
[![CI](https://img.shields.io/github/actions/workflow/status/William-De71/gladys-red-sea-reefbeat/release.yml?branch=main&label=CI)](https://github.com/William-De71/gladys-red-sea-reefbeat/actions/workflows/release.yml)
[![Gladys](https://img.shields.io/badge/Gladys-%E2%89%A5%205.3.0-2f6fb5)](https://gladysassistant.com)

![Red Sea ReefBeat para Gladys Assistant](cover.jpg)

Integración externa de [Gladys Assistant](https://gladysassistant.com) para los equipos de acuario **Red Sea ReefBeat**: ReefATO+, ReefDose, ReefLED, ReefMat, ReefRun y ReefWave en Gladys, en su red local y sin la nube de Red Sea, con escenas que le avisan de una fuga, un depósito vacío o un suplemento casi agotado, y widgets para el arrecife.

Documentación de usuario: [English](docs/en.md) · [Français](docs/fr.md) · [Deutsch](docs/de.md) · [Español](docs/es.md).

Sin relación con Red Sea. Escrita a partir de la API web local de los equipos tal como la describe la integración libre de Home Assistant [Elwinmage/ha-reefbeat-component](https://github.com/Elwinmage/ha-reefbeat-component) (MIT), con las respuestas de equipos reales que publica (sin código copiado), y probada contra equipos simulados servidos por HTTP; aún no contra equipos ReefBeat reales.

## Funciones

- **Local, sin nube**: Gladys consulta cada equipo en HTTP simple, como la app ReefBeat en casa; sin cuenta de Red Sea.
- **Encontrados solos**: una búsqueda SSDP que lanza Gladys, o las direcciones IP que escriba; un equipo que cambia de dirección se vuelve a encontrar.
- **Un dispositivo Gladys por equipo ReefBeat**: ReefATO+ (depósito, rellenados, sonda de fuga, temperatura), ReefDose 2 / 4 (por cabezal: suplemento restante, días restantes, dosis), ReefLED (canales G1 o intensidad G2, luz de luna, temperatura de la pantalla), ReefMat (resto del rollo), ReefRun (bombas), ReefWave (modo); un interruptor de mantenimiento y otro de encendido/apagado en cada uno.
- **Órdenes desactivadas por defecto**: un acuario está vivo; mantenimiento, encendido/apagado, rellenado y avance automáticos, dosis manuales necesitan un interruptor.
- **4 desencadenantes de escena**, **4 acciones de escena** y **2 widgets** (abajo), un botón **Probar la conexión**.
- Cuatro idiomas en todas partes: inglés, francés, alemán, español.

## Funcionamiento

![Arquitectura: el contenedor de la integración encuentra los equipos ReefBeat con la búsqueda SSDP de Gladys y los lee por HTTP en la red local (ilustración)](docs/assets/architecture.svg)

```mermaid
flowchart LR
  G[(Gladys)] -- "REST /api/integration/v1/* + WebSocket" --> I[contenedor gladys-red-sea-reefbeat]
  I -- "dispositivos, estados cambiados, eventos de escena, widgets" --> G
  G -- "búsqueda SSDP (ssdp:all), respuestas en bruto" --> I
  I -- "GET /device-info, /dashboard, /mode (cada 30 s)" --> R[Equipos ReefBeat]
  I -- "POST /maintenance, /off, /head/n/manual, /advance, /resume; PUT /configuration" --> R
  S[(/data/state.json)] -- "equipos encontrados, suplementos bajos avisados" --> I
```

De una lectura a una orden:

```mermaid
sequenceDiagram
  participant U as Usuario
  participant G as Gladys
  participant I as Integración
  participant R as ReefDose
  U->>G: Descubrimiento, búsqueda
  G->>I: petición de búsqueda
  I->>G: scanNetwork('ssdp')
  G-->>I: direcciones que responden
  I->>R: GET /device-info
  R-->>I: hw_type reef-dosing, hwid
  I->>G: dispositivos descubiertos
  U->>G: añade la ReefDose
  I->>R: GET /dashboard, /mode (cada 30 s)
  I->>G: estados cambiados
  R-->>I: cabezal 2: quedan 2 días
  I->>G: evento supplement_low
  G->>I: acción de escena manual_dose (cabezal 2, 5 ml)
  I->>R: POST /head/2/manual
```

### Transporte

Solo local: HTTP simple hacia cada equipo de su red. Los equipos se encuentran con una búsqueda SSDP que Gladys lanza para la integración (el contenedor no alcanza el multicast). Ningún dato sale de su red.

## Dispositivos y funciones

| Equipo             | Función                                            | Categoría / tipo                                        | Unidad     |
| ------------------ | -------------------------------------------------- | ------------------------------------------------------- | ---------- |
| Todos              | Modo                                               | `text` / `text`                                         | —          |
| Todos              | Mantenimiento, En marcha                           | `switch` / binario                                      | —          |
| ReefATO+           | Resto del depósito, repuesto hoy                   | `volume-sensor` / entero                                | ml         |
| ReefATO+           | Días de depósito restantes                         | `duration` / entero                                     | días       |
| ReefATO+           | Rellenados de hoy, en total                        | `counter-sensor` / entero                               | —          |
| ReefATO+           | Nivel del agua                                     | `text` / `text`                                         | —          |
| ReefATO+           | Sonda de fuga                                      | `leak-sensor` / binario                                 | —          |
| ReefATO+           | Temperatura                                        | `temperature-sensor` / decimal                          | °C         |
| ReefATO+           | Rellenado automático                               | `switch` / binario                                      | —          |
| ReefDose (cabezal) | Resto del recipiente, dosis diaria, dosificado hoy | `volume-sensor` / decimal                               | ml         |
| ReefDose (cabezal) | Días restantes                                     | `duration` / entero                                     | días       |
| ReefLED            | Blanco, azul (G1) o intensidad (G2), luz de luna   | `light` / brillo (solo lectura)                         | %          |
| ReefLED            | Temperatura de la pantalla                         | `device-temperature-sensor` / decimal                   | °C         |
| ReefMat            | Resto del rollo                                    | `distance-sensor` / decimal                             | m          |
| ReefMat            | Días de rollo restantes, nivel, avance automático  | `duration`, `text`, `switch`                            | días, —, — |
| ReefRun (bomba)    | Velocidad, temperatura, estado                     | `fan` / porcentaje, `device-temperature-sensor`, `text` | %, °C, —   |

## Disparadores, acciones de escena y widgets

![Ilustración generada de los dos widgets: el acuario de arrecife con sus mosaicos y el modo de cada equipo, y los cabezales de la ReefDose con el botón de dosis manual — no es una captura de pantalla](docs/assets/widgets.es.png)

| Tipo           | Clave                | Uso                                                                      |
| -------------- | -------------------- | ------------------------------------------------------------------------ |
| Desencadenante | `mode_changed`       | Mantenimiento, alimentación, emergencia, ATO vacío, fin del rollo, auto… |
| Desencadenante | `leak_changed`       | La sonda de fuga de un ReefATO+ se moja o se seca                        |
| Desencadenante | `supplement_low`     | Un cabezal de ReefDose alcanza la alerta de stock                        |
| Desencadenante | `connection_changed` | Un equipo sin respuesta desde hace 90 s (perdido) o de vuelta            |
| Acción         | `manual_dose`        | Dosificar de 0,1 a 500 ml en un cabezal (órdenes permitidas)             |
| Acción         | `mat_advance`        | Avanzar el rollo ReefMat                                                 |
| Acción         | `ato_resume`         | Reanudar el ReefATO+ tras un depósito vacío                              |
| Acción         | `led_resume_program` | ReefLED: volver a su programa                                            |
| Widget         | `aquarium`           | Depósito, suplemento más bajo, rollo, modo de cada equipo                |
| Widget         | `doser`              | Los cabezales de una ReefDose, botón Dosis manual                        |

Ejemplos: cuando la sonda de fuga del ATO se moja → enviar un mensaje y encender una luz; cuando un suplemento se acaba → añadirlo a la lista de la compra; cada domingo a las 10:00 → mantenimiento de todos los equipos, desactivado una hora después.

## Requisitos

- Gladys Assistant **5.3.0** o posterior (las instancias más antiguas no pueden instalarla).
- Equipos ReefBeat configurados en la app ReefBeat, en la misma red que Gladys, con direcciones IP fijas.
- ReefControl y ReefPower aún no son compatibles.

## Instalación

- **Desde la tienda**: Integraciones → Red Sea ReefBeat → Instalar, y acepte el descubrimiento de red.
- **Desde la URL del repositorio**: Integraciones → integración externa → `https://github.com/William-De71/gladys-red-sea-reefbeat`.
- **Modo desarrollador**: ejecute `npm start` con las variables que da Gladys (vea Desarrollo).

## Configuración

| Campo o botón        | Por defecto | Significado                                                         |
| -------------------- | ----------- | ------------------------------------------------------------------- |
| Direcciones IP       | —           | Opcional: `192.168.1.40, 192.168.1.41` si la búsqueda olvida alguno |
| Permitir órdenes     | no          | Mantenimiento, encendido/apagado, ajustes y dosis desde Gladys      |
| Intervalo de lectura | 30 s        | De 15 a 300 segundos                                                |
| Idioma de los textos | automático  | Nombres de las funciones y modos                                    |
| Probar la conexión   | —           | Busca, lee cada equipo, muestra el estado de las órdenes            |

## Uso

1. Instale la integración y acepte su descubrimiento de red, luego pulse **Probar la conexión**.
2. **Descubrimiento**, lance una búsqueda y añada sus equipos ReefBeat.
3. Añada los widgets **Acuario de arrecife** y **ReefDose** a un panel.
4. Escriba sus escenas: una fuga, un depósito vacío, un suplemento casi agotado, una rutina de mantenimiento.

## Desarrollo

```bash
npm install
npm test                       # node --test, equipos simulados solo en 127.0.0.1
npm run lint                   # ESLint
npm run format:check           # Prettier
npx github:GladysAssistant/integration-store . --skip-image-check
scripts/build-cover.sh         # cover.jpg desde docs/assets/cover.svg
docs/illustrations/render.sh   # docs/assets/widgets.<idioma>.png
```

En local, el SDK lee `GLADYS_HOST_API_URL`, `GLADYS_INTEGRATION_TOKEN` y `GLADYS_INTEGRATION_SELECTOR` (que da Gladys en modo desarrollador), y la integración lee `TZ` (primera estimación del idioma). `DEBUG=gladys-integration-sdk` muestra los registros del SDK.

Las pruebas hacen funcionar equipos ReefBeat simulados en 127.0.0.1 (un servidor HTTP cada uno: ReefATO+, ReefDose 4, ReefLED G1 y G2, ReefMat, ReefRun, ReefWave con su rareza 503, un ReefControl no compatible): el cliente HTTP, el modelo de cada tipo, los dispositivos (campos que exige el descubrimiento, pares categoría / tipo, unidades, estados), las respuestas SSDP, los widgets (`validateWidgetContent`), el manifiesto, los cuatro idiomas, el script de publicación y toda la integración contra el Gladys simulado del SDK (desencadenantes, órdenes y su interruptor, sin eco, un equipo perdido, un reinicio). `test/structure.test.js` congela cada clave que guardan los usuarios.

## Proceso de publicación

![Cadena de publicación (ilustración)](docs/assets/release-pipeline.svg)

Cada fusión en `main` lanza la CI y calcula la versión según los [Conventional Commits](https://www.conventionalcommits.org/) desde la última etiqueta: `feat` → menor, `fix` / `perf` → parche, `!` o `BREAKING CHANGE` → mayor (una menor antes de 1.0.0); `docs`, `chore`, `ci`, `test`, `style`, `refactor`, `build` solos no publican nada. Se genera la sección del changelog, se sube la etiqueta, se construye la imagen multiarquitectura, luego `main` recibe el commit de publicación, se crea la GitHub Release y un último job comprueba la imagen pública, el validador de la tienda y el topic.

- El título de la pull request se convierte en el commit squash y luego en la línea del changelog: escríbalo en inglés, para el usuario (`pr-title.yml` lo comprueba). Nunca edite `CHANGELOG.md` a mano.
- La 1.0.0 es una decisión: Actions → Release → Run workflow con `release-as: 1.0.0`. `dry-run` muestra la versión y las notas sin publicar.
- **Rama protegida**: los rulesets exigen una pull request en `main` y bloquean las etiquetas `v*`; solo pasan el mantenedor y las deploy keys. La publicación sube con la deploy key del entorno `release` (secreto `RELEASE_DEPLOY_KEY`, solo `main`): una ejecución desde otra rama nunca la obtiene. `build.yml` y `github-release.yml` no arrancan con una etiqueta: la publicación los llama, o lánzelos a mano (Actions → Run workflow, con `version` para la imagen) para terminar una publicación.
- Tras la primera publicación, haga público el paquete `ghcr.io` (Package settings → Change visibility), o Gladys no podrá descargarlo.

## Solución de problemas

Vea [docs/es.md](docs/es.md#solución-de-problemas). Informe de los problemas con las versiones de Gladys y de la integración, los modelos y firmwares de los equipos, el resultado de «Probar la conexión» y los registros de la integración.

## Contribuir

Las issues y pull requests son bienvenidas. Ejecute `npm run format:check && npm run lint && npm test` antes de abrir una pull request, y mantenga sin cambios cada external id y cada clave guardada (vea [CLAUDE.md](CLAUDE.md)). Las capturas de las respuestas de un ReefControl o un ReefPower son bienvenidas para darles soporte.

## Seguridad

Vea [SECURITY.md](SECURITY.md): informe de las vulnerabilidades en privado. Los equipos ReefBeat sirven su API local en HTTP simple y sin contraseña, en su red: cualquiera en ella puede controlarlos, con o sin Gladys. Manténgalos en su red local y nunca abra su puerto a Internet. Las órdenes desde Gladys están desactivadas por defecto.

## Capturas por venir

Las imágenes de arriba son ilustraciones, no capturas de pantalla. Las capturas reales irán en `docs/assets/screenshots/` (PNG, 1280 × 800): `configuration.png` (direcciones, el interruptor de las órdenes y «Probar la conexión»), `discovery.png` (los equipos ReefBeat encontrados), `device.png` (las funciones de una ReefDose), `scene.png` (una escena sobre la sonda de fuga).

## Licencia

[Licencia Apache 2.0](LICENSE) — vea también [NOTICE](NOTICE). Red Sea, ReefBeat, ReefATO, ReefDose, ReefLED, ReefMat, ReefRun y ReefWave son marcas de Red Sea, citadas aquí solo para decir con qué equipos funciona la integración. Gracias a la documentación y al SDK de Gladys, y a los autores de ha-reefbeat-component.
