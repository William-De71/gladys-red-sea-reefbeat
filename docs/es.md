# Red Sea ReefBeat

## Presentación

Esta integración lleva sus equipos de acuario **Red Sea ReefBeat** a Gladys, en su red local: **ReefATO+** (reposición automática), **ReefDose 2 y 4** (dosificadoras), **ReefLED** (pantallas G1 y G2), **ReefMat** (filtro de rollo), **ReefRun** (bomba de retorno y skimmer) y **ReefWave** (bombas de oleaje).

Usos típicos: recibir un aviso cuando la sonda de fuga del ATO se moja, cuando su depósito está vacío o un suplemento de la dosificadora se acaba; dosificar un suplemento desde una escena; poner todos los equipos en mantenimiento con una sola escena mientras trabaja en el acuario; guardar el historial del depósito, las dosis y el rollo en Gladys.

Todo se queda en su red: Gladys habla directamente con cada equipo, como la app ReefBeat en casa. No se usa la nube de Red Sea y no hace falta ninguna cuenta.

## Requisitos previos

- Gladys Assistant 5.3.0 o posterior.
- Equipos ReefBeat configurados en la app ReefBeat y conectados a la misma red que Gladys. Asígneles direcciones IP fijas en su router.
- ReefControl y ReefPower aún no son compatibles: «Probar la conexión» los indica.

## Configuración

1. Instale la integración y acepte su **descubrimiento de red** (una búsqueda SSDP que Gladys lanza en su red).
2. **Direcciones IP** (opcional): déjelo vacío si la búsqueda encuentra sus equipos. Si no, escriba sus direcciones IP separadas por comas, por ejemplo `192.168.1.40, 192.168.1.41` (equipos en otra subred, una red que filtra el descubrimiento).
3. **Permitir órdenes**: desactivado por defecto. Un acuario mantiene seres vivos: mientras no lo active, Gladys solo lee sus equipos. Después, mantenimiento, encendido/apagado, rellenado y avance automáticos, dosis manuales y el programa de las LED se controlan desde los dispositivos, las escenas y los widgets.
4. **Intervalo de lectura**: cada cuánto lee Gladys los equipos, 30 segundos por defecto (de 15 a 300).
5. Pulse **Probar la conexión**: busca los equipos, lee cada uno e indica si las órdenes están permitidas.

## Uso

### Dispositivos

Abra **Descubrimiento** y lance una búsqueda: un dispositivo Gladys por equipo ReefBeat, con el nombre de su modelo y el final de su número de serie (cámbielo como quiera). Cada uno tiene su **Modo** (automático, mantenimiento, apagado, alimentación, emergencia, depósito vacío, fin del rollo…), un interruptor **Mantenimiento** y un interruptor **En marcha** (apagado, detiene el equipo).

| Equipo   | Funciones de Gladys                                                                                                                                                                  |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| ReefATO+ | Resto del depósito (ml), días de depósito restantes, repuesto hoy (ml), rellenados de hoy y en total, nivel del agua, sonda de fuga, temperatura, rellenado automático (interruptor) |
| ReefDose | Por cabezal: resto de suplemento en el recipiente (ml), días restantes, dosis diaria (ml), dosificado hoy (ml)                                                                       |
| ReefLED  | Canales blanco y azul (G1: 50, 90, 160) o intensidad (G2: 60, 115, 170), luz de luna (%), temperatura de la pantalla                                                                 |
| ReefMat  | Resto del rollo (m), días de rollo restantes, nivel del rollo, avance automático (interruptor)                                                                                       |
| ReefRun  | Por bomba: velocidad (%), temperatura, estado                                                                                                                                        |
| ReefWave | Solo modo, mantenimiento y marcha (su programa de olas vive en la nube de Red Sea)                                                                                                   |

### Widgets del panel

![Ilustración generada de los dos widgets: el acuario de arrecife con sus mosaicos y el modo de cada equipo, y los cabezales de la ReefDose con el botón de dosis manual — no es una captura de pantalla](https://raw.githubusercontent.com/William-De71/gladys-red-sea-reefbeat/main/docs/assets/widgets.es.png)

- **Acuario de arrecife**: mosaicos para lo que se acaba (depósito del ATO y sus días restantes, el suplemento que se acaba primero, el rollo ReefMat y sus días restantes), y una fila por equipo con su modo; una fuga o un equipo sin respuesta en rojo.
- **ReefDose**: los cabezales de una dosificadora (la del ajuste del widget, la primera si está vacío): suplemento, ml al día y hoy, ml restantes, días restantes como insignia; con las órdenes permitidas, un botón **Dosis manual** que pide el cabezal y el volumen.

### Escenas

Desencadenantes:

- **Modo cambiado**: un equipo entra en mantenimiento, alimentación o emergencia, el depósito del ATO está vacío, el rollo ReefMat se termina, un equipo vuelve a automático… (no para un cambio hecho por Gladys). Filtro por equipo y por nuevo modo.
- **Sonda de fuga**: la sonda de fuga de un ReefATO+ se moja, o vuelve a secarse.
- **Suplemento casi agotado**: a un cabezal le quedan tan pocos días como la alerta de stock de la dosificadora (2 días por defecto); una vez, hasta rellenar el recipiente.
- **Equipo perdido o de vuelta**: un equipo deja de responder durante 90 segundos al menos, o vuelve a responder.

Acciones (órdenes permitidas): **Dosis manual** (dosificadora, cabezal, de 0,1 a 500 ml), **Avanzar el rollo ReefMat**, **Reanudar el ReefATO+ tras un depósito vacío**, **ReefLED: volver a su programa**.

Una medida es un valor de dispositivo: use la condición habitual «Valor de un dispositivo» para compararla (depósito por debajo de 2 000 ml, rollo por debajo de 3 m…).

Ejemplos:

- Cuando la sonda de fuga del ATO se moja → enviar un mensaje a su teléfono y encender la luz de la entrada.
- Cuando un suplemento se acaba → añadir «{{triggerEvent.data.supplement}}» a su lista de la compra.
- Cada domingo a las 10:00 → activar el interruptor de mantenimiento de todos los equipos, y desactivarlo una hora después.

### Transporte

Solo local: la integración consulta cada equipo en HTTP simple en su red (`/device-info`, `/dashboard`, `/mode`…), como la app ReefBeat en la misma red. Los equipos se encuentran con una búsqueda SSDP que Gladys lanza para la integración. Ningún dato sale de su red.

## Solución de problemas

- **Ningún equipo encontrado**: compruebe que Gladys y los equipos están en la misma red; escriba sus direcciones IP en la configuración; tras una reinstalación, acepte el descubrimiento de red.
- **«no responde»**: abra `http://<dirección>/device-info` en un navegador de la misma red; asigne al equipo una dirección IP fija en su router. Un equipo cuya dirección cambió se vuelve a encontrar en la siguiente búsqueda.
- **«Órdenes desactivadas»**: active «Permitir órdenes» en la configuración.
- **Un valor no cambia**: algunos valores solo los envía el equipo si su función está activa (sonda de temperatura del ATO, sonda de fuga).
- Para informar de un problema: las versiones de Gladys y de la integración, el resultado de «Probar la conexión» y los registros de la integración (Integraciones → Red Sea ReefBeat).
