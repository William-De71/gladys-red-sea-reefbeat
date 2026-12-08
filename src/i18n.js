// -----------------------------------------------------------------------------
// Texts of the integration, in English, French, German and Spanish (English
// fallback).
//
// The manifest carries its own labels; these are the texts the code writes at
// runtime: feature names, modes, widget contents, toasts, messages of the
// Configuration screen. Vocabulary of the Gladys interface (appareil / Gerät /
// dispositivo) and of reef keepers (osmolateur / Nachfüllanlage / reposición,
// pompe doseuse / Dosierpumpe / dosificadora, rouleau / Vliesrolle / rollo).
// The Red Sea product names (ReefATO+, ReefDose…) stay as they are.
// -----------------------------------------------------------------------------

const LANGUAGES = ['en', 'fr', 'de', 'es'];

const TEXTS = {
  // Feature names.
  feature_mode: { en: 'Mode', fr: 'Mode', de: 'Modus', es: 'Modo' },
  feature_maintenance: { en: 'Maintenance', fr: 'Maintenance', de: 'Wartung', es: 'Mantenimiento' },
  feature_power: { en: 'Running', fr: 'En marche', de: 'In Betrieb', es: 'En marcha' },
  feature_volume_left: {
    en: 'Reservoir left',
    fr: 'Reste du réservoir',
    de: 'Rest im Behälter',
    es: 'Resto del depósito',
  },
  feature_days_left: {
    en: 'Days of reservoir left',
    fr: 'Jours de réservoir restants',
    de: 'Verbleibende Behältertage',
    es: 'Días de depósito restantes',
  },
  feature_today_volume: {
    en: 'Topped off today',
    fr: 'Appoint du jour',
    de: 'Heute nachgefüllt',
    es: 'Repuesto hoy',
  },
  feature_today_fills: {
    en: 'Fills today',
    fr: 'Remplissages du jour',
    de: 'Füllungen heute',
    es: 'Rellenados de hoy',
  },
  feature_total_fills: {
    en: 'Fills in total',
    fr: 'Remplissages au total',
    de: 'Füllungen gesamt',
    es: 'Rellenados en total',
  },
  feature_water_level: {
    en: 'Water level',
    fr: 'Niveau d’eau',
    de: 'Wasserstand',
    es: 'Nivel del agua',
  },
  feature_leak: { en: 'Leak probe', fr: 'Sonde de fuite', de: 'Lecksensor', es: 'Sonda de fuga' },
  feature_temperature: {
    en: 'Temperature',
    fr: 'Température',
    de: 'Temperatur',
    es: 'Temperatura',
  },
  feature_auto_fill: {
    en: 'Automatic filling',
    fr: 'Remplissage automatique',
    de: 'Automatisches Nachfüllen',
    es: 'Rellenado automático',
  },
  feature_head_container: {
    en: 'Head {head} · {supplement} · left',
    fr: 'Tête {head} · {supplement} · restant',
    de: 'Kopf {head} · {supplement} · Rest',
    es: 'Cabezal {head} · {supplement} · resto',
  },
  feature_head_days: {
    en: 'Head {head} · {supplement} · days left',
    fr: 'Tête {head} · {supplement} · jours restants',
    de: 'Kopf {head} · {supplement} · Resttage',
    es: 'Cabezal {head} · {supplement} · días restantes',
  },
  feature_head_daily: {
    en: 'Head {head} · {supplement} · daily dose',
    fr: 'Tête {head} · {supplement} · dose quotidienne',
    de: 'Kopf {head} · {supplement} · Tagesdosis',
    es: 'Cabezal {head} · {supplement} · dosis diaria',
  },
  feature_head_today: {
    en: 'Head {head} · {supplement} · dosed today',
    fr: 'Tête {head} · {supplement} · dosé aujourd’hui',
    de: 'Kopf {head} · {supplement} · heute dosiert',
    es: 'Cabezal {head} · {supplement} · dosificado hoy',
  },
  feature_intensity: { en: 'Intensity', fr: 'Intensité', de: 'Intensität', es: 'Intensidad' },
  feature_white: { en: 'White channel', fr: 'Canal blanc', de: 'Weißkanal', es: 'Canal blanco' },
  feature_blue: { en: 'Blue channel', fr: 'Canal bleu', de: 'Blaukanal', es: 'Canal azul' },
  feature_moon: { en: 'Moonlight', fr: 'Clair de lune', de: 'Mondlicht', es: 'Luz de luna' },
  feature_lamp_temperature: {
    en: 'Lamp temperature',
    fr: 'Température de la rampe',
    de: 'Lampentemperatur',
    es: 'Temperatura de la pantalla',
  },
  feature_remaining_length: {
    en: 'Roll left',
    fr: 'Reste du rouleau',
    de: 'Rest der Rolle',
    es: 'Resto del rollo',
  },
  feature_roll_days_left: {
    en: 'Days of roll left',
    fr: 'Jours de rouleau restants',
    de: 'Verbleibende Rollentage',
    es: 'Días de rollo restantes',
  },
  feature_roll_level: {
    en: 'Roll level',
    fr: 'Niveau du rouleau',
    de: 'Rollenstand',
    es: 'Nivel del rollo',
  },
  feature_auto_advance: {
    en: 'Automatic advance',
    fr: 'Avance automatique',
    de: 'Automatischer Vorschub',
    es: 'Avance automático',
  },
  feature_pump_speed: {
    en: 'Pump {pump} · {name} · speed',
    fr: 'Pompe {pump} · {name} · vitesse',
    de: 'Pumpe {pump} · {name} · Leistung',
    es: 'Bomba {pump} · {name} · velocidad',
  },
  feature_pump_temperature: {
    en: 'Pump {pump} · {name} · temperature',
    fr: 'Pompe {pump} · {name} · température',
    de: 'Pumpe {pump} · {name} · Temperatur',
    es: 'Bomba {pump} · {name} · temperatura',
  },
  feature_pump_state: {
    en: 'Pump {pump} · {name} · state',
    fr: 'Pompe {pump} · {name} · état',
    de: 'Pumpe {pump} · {name} · Zustand',
    es: 'Bomba {pump} · {name} · estado',
  },

  // Modes and states.
  mode_auto: { en: 'Automatic', fr: 'Automatique', de: 'Automatisch', es: 'Automático' },
  mode_maintenance: { en: 'Maintenance', fr: 'Maintenance', de: 'Wartung', es: 'Mantenimiento' },
  mode_off: { en: 'Off', fr: 'Arrêté', de: 'Aus', es: 'Apagado' },
  mode_feeding: { en: 'Feeding', fr: 'Nourrissage', de: 'Fütterung', es: 'Alimentación' },
  mode_emergency: { en: 'Emergency', fr: 'Urgence', de: 'Notfall', es: 'Emergencia' },
  mode_manual: { en: 'Manual', fr: 'Manuel', de: 'Manuell', es: 'Manual' },
  mode_timer: { en: 'Timer', fr: 'Minuterie', de: 'Timer', es: 'Temporizador' },
  mode_setup: { en: 'Setup', fr: 'Configuration', de: 'Einrichtung', es: 'Configuración' },
  mode_empty: {
    en: 'Reservoir empty',
    fr: 'Réservoir vide',
    de: 'Behälter leer',
    es: 'Depósito vacío',
  },
  mode_end_of_roll: {
    en: 'End of roll',
    fr: 'Fin de rouleau',
    de: 'Rollenende',
    es: 'Fin del rollo',
  },
  level_ok: { en: 'Normal', fr: 'Normal', de: 'Normal', es: 'Normal' },
  level_low: { en: 'Low', fr: 'Bas', de: 'Niedrig', es: 'Bajo' },
  level_high: { en: 'High', fr: 'Haut', de: 'Hoch', es: 'Alto' },
  roll_full: { en: 'Full', fr: 'Plein', de: 'Voll', es: 'Lleno' },
  roll_high: { en: 'High', fr: 'Haut', de: 'Hoch', es: 'Alto' },
  roll_half: { en: 'Half', fr: 'À moitié', de: 'Halb', es: 'A la mitad' },
  roll_medium: { en: 'Medium', fr: 'Moyen', de: 'Mittel', es: 'Medio' },
  roll_low: { en: 'Low', fr: 'Bas', de: 'Niedrig', es: 'Bajo' },
  roll_empty: { en: 'Empty', fr: 'Vide', de: 'Leer', es: 'Vacío' },
  pump_state_operational: { en: 'Running', fr: 'En marche', de: 'In Betrieb', es: 'En marcha' },
  pump_state_missing: {
    en: 'Not connected',
    fr: 'Non branchée',
    de: 'Nicht angeschlossen',
    es: 'No conectada',
  },
  pump_state_off: { en: 'Off', fr: 'Arrêtée', de: 'Aus', es: 'Apagada' },
  pump_state_stalled: { en: 'Blocked', fr: 'Bloquée', de: 'Blockiert', es: 'Bloqueada' },
  pump_type_return: { en: 'return', fr: 'remontée', de: 'Förderpumpe', es: 'retorno' },
  pump_type_skimmer: { en: 'skimmer', fr: 'écumeur', de: 'Abschäumer', es: 'skimmer' },
  pump_type_other: { en: 'pump', fr: 'pompe', de: 'Pumpe', es: 'bomba' },
  kind_ato: { en: 'ReefATO+', fr: 'ReefATO+', de: 'ReefATO+', es: 'ReefATO+' },
  kind_dose: { en: 'ReefDose', fr: 'ReefDose', de: 'ReefDose', es: 'ReefDose' },
  kind_led: { en: 'ReefLED', fr: 'ReefLED', de: 'ReefLED', es: 'ReefLED' },
  kind_mat: { en: 'ReefMat', fr: 'ReefMat', de: 'ReefMat', es: 'ReefMat' },

  // Configuration screen.
  statusScanning: {
    en: 'Looking for ReefBeat devices on the network…',
    fr: 'Recherche des appareils ReefBeat sur le réseau…',
    de: 'Suche nach ReefBeat-Geräten im Netzwerk…',
    es: 'Buscando dispositivos ReefBeat en la red…',
  },
  statusNone: {
    en: 'No ReefBeat device found. Run a scan in Discovery, or type their IP addresses below.',
    fr: 'Aucun appareil ReefBeat trouvé. Lancez une recherche dans Découverte, ou saisissez leurs adresses IP ci-dessous.',
    de: 'Kein ReefBeat-Gerät gefunden. Starte eine Suche unter Erkennung oder gib ihre IP-Adressen unten ein.',
    es: 'No se encontró ningún dispositivo ReefBeat. Lance una búsqueda en Descubrimiento o escriba sus direcciones IP abajo.',
  },
  statusOk: {
    en: '{count} ReefBeat device(s) answering: {devices}.',
    fr: '{count} appareil(s) ReefBeat répondent : {devices}.',
    de: '{count} ReefBeat-Gerät(e) antworten: {devices}.',
    es: '{count} dispositivo(s) ReefBeat responden: {devices}.',
  },
  statusPartial: {
    en: '{count} of {total} ReefBeat devices answering. Silent: {silent}.',
    fr: '{count} appareils ReefBeat sur {total} répondent. Muets : {silent}.',
    de: '{count} von {total} ReefBeat-Geräten antworten. Stumm: {silent}.',
    es: 'Responden {count} de {total} dispositivos ReefBeat. Sin respuesta: {silent}.',
  },
  testScan: {
    en: 'Network scan: {hosts} UPnP device(s) answered.',
    fr: 'Recherche réseau : {hosts} appareil(s) UPnP ont répondu.',
    de: 'Netzwerksuche: {hosts} UPnP-Gerät(e) haben geantwortet.',
    es: 'Búsqueda en la red: respondieron {hosts} dispositivo(s) UPnP.',
  },
  testScan_forbidden: {
    en: 'Network scan refused by Gladys: reinstall the integration and accept its network discovery.',
    fr: 'Recherche réseau refusée par Gladys : réinstallez l’intégration et acceptez sa découverte réseau.',
    de: 'Netzwerksuche von Gladys abgelehnt: installiere die Integration neu und erlaube ihre Netzwerkerkennung.',
    es: 'Gladys rechazó la búsqueda en la red: reinstale la integración y acepte su descubrimiento de red.',
  },
  testScan_busy: {
    en: 'Network scan already running, try again in a few seconds.',
    fr: 'Recherche réseau déjà en cours, réessayez dans quelques secondes.',
    de: 'Netzwerksuche läuft bereits, versuche es in ein paar Sekunden erneut.',
    es: 'Búsqueda en la red ya en curso, inténtelo de nuevo en unos segundos.',
  },
  testScan_failed: {
    en: 'Network scan failed: this Gladys may not support it. The IP addresses typed below still work.',
    fr: 'La recherche réseau a échoué : ce Gladys ne la gère peut-être pas. Les adresses IP saisies ci-dessous fonctionnent quand même.',
    de: 'Netzwerksuche fehlgeschlagen: dieses Gladys unterstützt sie vielleicht nicht. Die unten eingegebenen IP-Adressen funktionieren trotzdem.',
    es: 'La búsqueda en la red falló: puede que este Gladys no la admita. Las direcciones IP escritas abajo siguen funcionando.',
  },
  testDevice: {
    en: '✓ {name} ({model}) at {address}: {mode}',
    fr: '✓ {name} ({model}) à {address} : {mode}',
    de: '✓ {name} ({model}) unter {address}: {mode}',
    es: '✓ {name} ({model}) en {address}: {mode}',
  },
  testDeviceSilent: {
    en: '✗ {name} ({model}) at {address} does not answer: {error}',
    fr: '✗ {name} ({model}) à {address} ne répond pas : {error}',
    de: '✗ {name} ({model}) unter {address} antwortet nicht: {error}',
    es: '✗ {name} ({model}) en {address} no responde: {error}',
  },
  testUnsupported: {
    en: '– {model} at {address}: not supported yet.',
    fr: '– {model} à {address} : pas encore pris en charge.',
    de: '– {model} unter {address}: noch nicht unterstützt.',
    es: '– {model} en {address}: aún no compatible.',
  },
  testControl: {
    en: 'Commands from Gladys: {state}.',
    fr: 'Commandes depuis Gladys : {state}.',
    de: 'Befehle von Gladys: {state}.',
    es: 'Órdenes desde Gladys: {state}.',
  },
  allowed: { en: 'allowed', fr: 'autorisées', de: 'erlaubt', es: 'permitidas' },
  forbidden: {
    en: 'off (see "Allow commands")',
    fr: 'désactivées (voir « Autoriser les commandes »)',
    de: 'aus (siehe „Befehle erlauben“)',
    es: 'desactivadas (vea «Permitir órdenes»)',
  },

  // Toasts.
  toastDose: {
    en: 'Dosing {volume} ml on head {head}.',
    fr: 'Dose de {volume} ml lancée sur la tête {head}.',
    de: 'Dosiere {volume} ml mit Kopf {head}.',
    es: 'Dosificando {volume} ml en el cabezal {head}.',
  },
  toastControlOff: {
    en: 'Commands are off: turn on "Allow commands" in the configuration.',
    fr: 'Commandes désactivées : activez « Autoriser les commandes » dans la configuration.',
    de: 'Befehle sind aus: aktiviere „Befehle erlauben“ in der Konfiguration.',
    es: 'Órdenes desactivadas: active «Permitir órdenes» en la configuración.',
  },
  toastFailed: {
    en: 'Failed: {error}',
    fr: 'Échec : {error}',
    de: 'Fehlgeschlagen: {error}',
    es: 'Error: {error}',
  },

  // Widgets.
  widgetNoDevice: {
    en: 'No ReefBeat device found yet: run a scan in Discovery.',
    fr: 'Aucun appareil ReefBeat trouvé pour l’instant : lancez une recherche dans Découverte.',
    de: 'Noch kein ReefBeat-Gerät gefunden: starte eine Suche unter Erkennung.',
    es: 'Aún no se encontró ningún dispositivo ReefBeat: lance una búsqueda en Descubrimiento.',
  },
  widgetNoDoser: {
    en: 'No ReefDose found.',
    fr: 'Aucune ReefDose trouvée.',
    de: 'Keine ReefDose gefunden.',
    es: 'No se encontró ninguna ReefDose.',
  },
  widgetOffline: {
    en: 'The ReefBeat devices do not answer: last known values.',
    fr: 'Les appareils ReefBeat ne répondent pas : dernières valeurs connues.',
    de: 'Die ReefBeat-Geräte antworten nicht: letzte bekannte Werte.',
    es: 'Los dispositivos ReefBeat no responden: últimos valores conocidos.',
  },
  tileReservoir: {
    en: 'ATO reservoir',
    fr: 'Réservoir osmo',
    de: 'Nachfüllbehälter',
    es: 'Depósito ATO',
  },
  tileReservoirDays: { en: 'Reservoir', fr: 'Réservoir', de: 'Behälter', es: 'Depósito' },
  tileSupplement: { en: 'Supplement', fr: 'Supplément', de: 'Zusatz', es: 'Suplemento' },
  tileRoll: { en: 'ReefMat', fr: 'ReefMat', de: 'ReefMat', es: 'ReefMat' },
  tileRollDays: { en: 'Roll', fr: 'Rouleau', de: 'Rolle', es: 'Rollo' },
  unitDays: { en: 'd', fr: 'j', de: 'T', es: 'd' },
  rowSilent: { en: 'Not answering', fr: 'Ne répond pas', de: 'Antwortet nicht', es: 'No responde' },
  rowSilentSince: {
    en: 'Silent, seen {ago}',
    fr: 'Muet, vu {ago}',
    de: 'Stumm, gesehen {ago}',
    es: 'Sin respuesta, visto {ago}',
  },
  rowLeak: {
    en: 'Leak detected!',
    fr: 'Fuite détectée !',
    de: 'Leck erkannt!',
    es: '¡Fuga detectada!',
  },
  moreDevices: {
    en: '+{count} more devices',
    fr: '+{count} autres appareils',
    de: '+{count} weitere Geräte',
    es: '+{count} dispositivos más',
  },
  noHeads: {
    en: 'No head set up on this doser.',
    fr: 'Aucune tête configurée sur cette pompe doseuse.',
    de: 'Kein Kopf an dieser Dosierpumpe eingerichtet.',
    es: 'Ningún cabezal configurado en esta dosificadora.',
  },
  headNumber: { en: 'Head {head}', fr: 'Tête {head}', de: 'Kopf {head}', es: 'Cabezal {head}' },
  perDay: { en: '{ml} ml/day', fr: '{ml} ml/jour', de: '{ml} ml/Tag', es: '{ml} ml/día' },
  today: { en: '{ml} ml today', fr: '{ml} ml aujourd’hui', de: '{ml} ml heute', es: '{ml} ml hoy' },
  left: { en: '{ml} ml left', fr: 'reste {ml} ml', de: 'Rest {ml} ml', es: 'quedan {ml} ml' },
  daysLeft: {
    en: '{days} d left',
    fr: '{days} j restants',
    de: 'noch {days} T',
    es: 'quedan {days} d',
  },
  head_off: { en: 'Off', fr: 'Arrêtée', de: 'Aus', es: 'Apagado' },
  head_paused: { en: 'Paused', fr: 'En pause', de: 'Pausiert', es: 'En pausa' },
  buttonDose: { en: 'Manual dose', fr: 'Dose manuelle', de: 'Manuelle Dosis', es: 'Dosis manual' },
  fieldHead: { en: 'Head', fr: 'Tête', de: 'Kopf', es: 'Cabezal' },
  fieldVolume: { en: 'Volume (ml)', fr: 'Volume (ml)', de: 'Menge (ml)', es: 'Volumen (ml)' },

  // Time.
  never: { en: 'never', fr: 'jamais', de: 'nie', es: 'nunca' },
  justNow: { en: 'just now', fr: 'à l’instant', de: 'gerade eben', es: 'ahora mismo' },
  minutesAgo: { en: '{n} min ago', fr: 'il y a {n} min', de: 'vor {n} Min.', es: 'hace {n} min' },
  hoursAgo: { en: '{n} h ago', fr: 'il y a {n} h', de: 'vor {n} Std.', es: 'hace {n} h' },
  daysAgo: { en: '{n} d ago', fr: 'il y a {n} j', de: 'vor {n} T.', es: 'hace {n} d' },
};

/**
 * @description Whether a value is one of the languages of the integration.
 * @param {unknown} language - The value.
 * @returns {boolean} A language.
 */
const isLanguage = (language) => LANGUAGES.includes(language);

/**
 * @description A text in a language (English fallback), with its
 * substitutions.
 * @param {string} key - The TEXTS key.
 * @param {string} language - The language.
 * @param {object} [values] - The substitutions.
 * @returns {string} The text.
 * @example
 * t('minutesAgo', 'fr', { n: 3 }); // -> 'il y a 3 min'
 */
function t(key, language, values = {}) {
  const entry = TEXTS[key];
  if (!entry) return key;
  const template = entry[language] ?? entry.en;
  return template.replace(/\{(\w+)\}/g, (_, name) => String(values[name] ?? ''));
}

/**
 * @description The text in every language, for a multi-language message.
 * @param {string|Function} key - The TEXTS key, or `(language) => string`.
 * @param {object} [values] - The substitutions.
 * @returns {{ en: string, fr: string, de: string, es: string }} The message.
 */
function all(key, values = {}) {
  return Object.fromEntries(
    LANGUAGES.map((language) => [
      language,
      typeof key === 'function' ? key(language) : t(key, language, values),
    ]),
  );
}

const locale = (language) => (isLanguage(language) ? language : 'en');

/**
 * @description A number written in a language ("20,5", "20.5").
 * @param {number} n - The number.
 * @param {string} language - The language.
 * @param {number} [digits] - The fraction digits at most.
 * @returns {string} The text.
 */
const formatNumber = (n, language, digits = 1) =>
  new Intl.NumberFormat(locale(language), { maximumFractionDigits: digits }).format(n);

/**
 * @description How long ago an instant was: "just now", "12 min ago".
 * @param {number|null} at - The instant, in ms (null: never).
 * @param {number} now - Now, in ms.
 * @param {string} language - The language.
 * @returns {string} The text.
 */
function ago(at, now, language) {
  if (!at) return t('never', language);
  const minutes = Math.floor((now - at) / 60000);
  if (minutes < 1) return t('justNow', language);
  if (minutes < 60) return t('minutesAgo', language, { n: minutes });
  const hours = Math.floor(minutes / 60);
  if (hours < 48) return t('hoursAgo', language, { n: hours });
  return t('daysAgo', language, { n: Math.floor(hours / 24) });
}

export { LANGUAGES, TEXTS, isLanguage, t, all, formatNumber, ago };
