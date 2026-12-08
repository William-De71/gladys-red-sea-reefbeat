// -----------------------------------------------------------------------------
// Dashboard widgets, built from the last readings (no request to the devices
// while building):
//
//   - aquarium: the reef at a glance: tiles for what runs out (ReefATO+
//               reservoir and its days left, the supplement that runs out
//               first, the ReefMat roll and its days left), then one row per
//               device with its mode, a leak or a silent device in red;
//   - doser:    the heads of a ReefDose (setting `device`, the first doser
//               when empty): supplement, ml a day and today, days left as a
//               badge; with "Allow commands", a "Manual dose" button whose
//               form asks the head and the volume.
//
// The content stays within the budget of the core (8 components, 6 tiles, 2
// texts, 1 status, 1 card-list, 4 buttons) and every text exists in the four
// languages (test/widgets.test.js runs validateWidgetContent on them).
// -----------------------------------------------------------------------------

import { WIDGET_COLORS } from '@gladysassistant/integration-sdk';
import { deviceName, modeText } from './device.js';
import { DOSE } from './events.js';
import { t, all, ago, formatNumber } from './i18n.js';

const WIDGETS = { AQUARIUM: 'aquarium', DOSER: 'doser' };
const WIDGET_ACTIONS = { DOSE: 'dose' };
const TTL = { AQUARIUM: 30, DOSER: 60 };
const MAX_ROWS = 10;
const DEFAULT_DOSE_ML = 5;

const CALM_MODES = ['auto'];
const ALERT_MODES = ['emergency', 'empty', 'end_of_roll', 'off'];

/**
 * @description A text-only content.
 * @param {string} text - The text.
 * @param {number} [ttl] - Its lifetime, in seconds.
 * @returns {object} The content.
 */
const messageContent = (text, ttl = 30) => ({
  ttl_seconds: ttl,
  components: [{ type: 'text', variant: 'body', text }],
});

/**
 * @description The color of a number of days left.
 * @param {number|null} days - Days left.
 * @param {number} [alert] - The alert threshold.
 * @returns {string} A widget color.
 */
const daysColor = (days, alert = 2) =>
  days === null
    ? WIDGET_COLORS.NEUTRAL
    : days <= alert
      ? WIDGET_COLORS.DANGER
      : days <= alert * 3
        ? WIDGET_COLORS.WARNING
        : WIDGET_COLORS.SUCCESS;

/**
 * @description The tiles of the aquarium widget.
 * @param {object[]} entries - The devices read.
 * @param {string} language - The language.
 * @returns {object[]} Value components (6 at most).
 */
function aquariumTiles(entries, language) {
  const tiles = [];
  const first = (kind) => entries.find((entry) => entry.identity.kind === kind && entry.values);
  const ato = first('ato');
  if (ato && ato.values.volumeLeft !== null) {
    tiles.push({
      type: 'value',
      label: t('tileReservoir', language),
      value: Math.round(ato.values.volumeLeft / 100) / 10,
      unit: 'L',
      icon: 'droplet',
      color: daysColor(ato.values.daysLeft),
    });
    if (ato.values.daysLeft !== null) {
      tiles.push({
        type: 'value',
        label: t('tileReservoirDays', language),
        value: ato.values.daysLeft,
        unit: t('unitDays', language),
        icon: 'calendar',
        color: daysColor(ato.values.daysLeft),
      });
    }
  }
  const heads = entries
    .filter((entry) => entry.identity.kind === 'dose' && entry.values)
    .flatMap((entry) =>
      entry.values.heads
        .filter((head) => head.state === 'on' && head.remainingDays !== null)
        .map((head) => ({ head, alert: entry.values.stockAlertDays })),
    )
    .sort((a, b) => a.head.remainingDays - b.head.remainingDays);
  if (heads.length > 0) {
    const { head, alert } = heads[0];
    tiles.push({
      type: 'value',
      label: (head.shortName || head.supplement || t('tileSupplement', language)).slice(0, 24),
      value: head.remainingDays,
      unit: t('unitDays', language),
      icon: 'activity',
      color: daysColor(head.remainingDays, alert),
    });
  }
  const mat = first('mat');
  if (mat && mat.values.remainingLength !== null) {
    tiles.push({
      type: 'value',
      label: t('tileRoll', language),
      value: Math.round(mat.values.remainingLength * 10) / 10,
      unit: 'm',
      icon: 'layers',
      color: daysColor(mat.values.daysLeft),
    });
    if (mat.values.daysLeft !== null) {
      tiles.push({
        type: 'value',
        label: t('tileRollDays', language),
        value: mat.values.daysLeft,
        unit: t('unitDays', language),
        icon: 'calendar',
        color: daysColor(mat.values.daysLeft),
      });
    }
  }
  return tiles.slice(0, 6);
}

/**
 * @description The row of a device in the aquarium widget.
 * @param {object} entry - The device.
 * @param {number} now - Now, in ms.
 * @param {string} language - The language.
 * @returns {object} A status item.
 */
function deviceRow(entry, now, language) {
  const label = deviceName(entry.identity).slice(0, 40);
  if (!entry.ok) {
    return {
      label,
      value: (entry.readAt
        ? t('rowSilentSince', language, { ago: ago(entry.readAt, now, language) })
        : t('rowSilent', language)
      ).slice(0, 40),
      color: WIDGET_COLORS.DANGER,
    };
  }
  const values = entry.values ?? {};
  if (values.leak === 1) {
    return {
      label,
      value: t('rowLeak', language),
      icon: 'alert-triangle',
      color: WIDGET_COLORS.DANGER,
    };
  }
  const mode = values.mode ?? null;
  return {
    label,
    value: (modeText(mode, language) ?? '?').slice(0, 40),
    color: CALM_MODES.includes(mode)
      ? WIDGET_COLORS.SUCCESS
      : ALERT_MODES.includes(mode)
        ? WIDGET_COLORS.DANGER
        : WIDGET_COLORS.WARNING,
  };
}

/**
 * @description The aquarium widget.
 * @param {object} options - Options.
 * @param {object[]} options.entries - The devices (with `externalId`).
 * @param {string} options.language - The language.
 * @param {number} options.now - Now, in ms.
 * @returns {object} The content.
 */
function buildAquariumWidget({ entries, language, now }) {
  if (entries.length === 0) return messageContent(t('widgetNoDevice', language));
  const components = [];
  if (entries.every((entry) => !entry.ok)) {
    components.push({ type: 'text', variant: 'body', text: t('widgetOffline', language) });
  }
  components.push(...aquariumTiles(entries, language));
  components.push({
    type: 'status',
    items: entries.slice(0, MAX_ROWS).map((entry) => deviceRow(entry, now, language)),
  });
  if (entries.length > MAX_ROWS) {
    components.push({
      type: 'text',
      variant: 'caption',
      text: t('moreDevices', language, { count: entries.length - MAX_ROWS }),
    });
  }
  return { ttl_seconds: TTL.AQUARIUM, components };
}

/**
 * @description The doser of a widget setting (the first one when empty).
 * @param {object[]} entries - The devices (with `externalId`).
 * @param {object} [settings] - `{ device }`.
 * @returns {object|null} The doser.
 */
function doserOf(entries, settings) {
  const dosers = entries.filter((entry) => entry.identity.kind === 'dose');
  const wanted = String(settings?.device ?? '');
  return dosers.find((entry) => entry.externalId === wanted) ?? dosers[0] ?? null;
}

/**
 * @description The doser widget.
 * @param {object} options - Options.
 * @param {object[]} options.entries - The devices (with `externalId`).
 * @param {boolean} options.allowControl - Commands allowed.
 * @param {object} [options.settings] - `{ device }`.
 * @param {string} options.language - The language.
 * @returns {object} The content.
 */
function buildDoserWidget({ entries, allowControl, settings, language }) {
  const doser = doserOf(entries, settings);
  if (!doser) return messageContent(t('widgetNoDoser', language));
  if (!doser.values) return messageContent(t('widgetOffline', language));
  const components = [];
  if (!doser.ok)
    components.push({ type: 'text', variant: 'body', text: t('widgetOffline', language) });
  components.push({
    type: 'text',
    variant: 'heading',
    text: deviceName(doser.identity).slice(0, 40),
  });
  const heads = doser.values.heads.filter((head) => head.state !== 'not-setup');
  if (heads.length === 0) {
    components.push({ type: 'text', variant: 'caption', text: t('noHeads', language) });
    return { ttl_seconds: TTL.DOSER, components };
  }
  components.push({
    type: 'card-list',
    display: 'list',
    items: heads.slice(0, 8).map((head) => {
      const parts = [t('headNumber', language, { head: head.head })];
      if (head.dailyDose !== null) {
        parts.push(t('perDay', language, { ml: formatNumber(head.dailyDose, language) }));
      }
      if (head.dosedToday !== null) {
        parts.push(t('today', language, { ml: formatNumber(head.dosedToday, language) }));
      }
      if (head.container !== null) {
        parts.push(t('left', language, { ml: formatNumber(Math.round(head.container), language) }));
      }
      return {
        title: (head.supplement || t('headNumber', language, { head: head.head })).slice(0, 60),
        subtitle: parts.join(' · ').slice(0, 120),
        ...(head.state !== 'on'
          ? {
              badge: {
                text: t(`head_${head.state === 'off' ? 'off' : 'paused'}`, language).slice(0, 16),
                color: WIDGET_COLORS.NEUTRAL,
              },
            }
          : head.remainingDays !== null
            ? {
                badge: {
                  text: t('daysLeft', language, { days: head.remainingDays }).slice(0, 16),
                  color: daysColor(head.remainingDays, doser.values.stockAlertDays),
                },
              }
            : {}),
      };
    }),
  });
  if (allowControl && doser.ok) {
    const usable = heads.filter((head) => head.state === 'on');
    if (usable.length > 0) {
      components.push({
        type: 'button',
        label: t('buttonDose', language).slice(0, 24),
        icon: 'droplet',
        style: 'primary',
        action: {
          key: WIDGET_ACTIONS.DOSE,
          params: { device: doser.externalId },
          confirm: true,
          fields: [
            {
              key: 'head',
              type: 'select',
              required: true,
              default: String(usable[0].head),
              label: all('fieldHead'),
              options: usable.map((head) => ({
                value: String(head.head),
                label: all((lang) =>
                  `${t('headNumber', lang, { head: head.head })} · ${head.supplement || '?'}`.slice(
                    0,
                    60,
                  ),
                ),
              })),
            },
            {
              key: 'volume',
              type: 'number',
              required: true,
              default: DEFAULT_DOSE_ML,
              min: DOSE.MIN_ML,
              max: DOSE.MAX_ML,
              label: all('fieldVolume'),
            },
          ],
        },
      });
    }
  }
  return { ttl_seconds: TTL.DOSER, components };
}

export {
  WIDGETS,
  WIDGET_ACTIONS,
  TTL,
  DEFAULT_DOSE_ML,
  daysColor,
  doserOf,
  buildAquariumWidget,
  buildDoserWidget,
};
