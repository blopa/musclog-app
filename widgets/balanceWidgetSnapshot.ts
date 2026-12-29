import { formatAppInteger } from 'platework/src/utils/formatAppNumber';

import {
  BALANCE_SCORE_COPY,
  type BalanceReading,
} from '@/components/progress/balance/balanceReadings';
import type { BalanceScoreSource } from '@/constants/settings';
import type { Translate } from '@/utils/translate';

// eslint-disable-next-line no-relative-import-paths/no-relative-import-paths -- Expo's initial-layout registry stubs project aliases.
import { WIDGET_ACTIONS, widgetActionUrl } from '../constants/widgetDeepLinks';
import { INITIAL_WIDGET_PALETTE, type WidgetPalette } from './widgetSnapshot';

export type BalanceWidgetState = 'ready' | 'private' | 'stale';

export type BalanceWidgetSticker = { uri: string; width: number; height: number };

export type BalanceWidgetRow = {
  key: BalanceScoreSource;
  kind: 'score' | 'note';
  label: string;
  score: string;
  caption: string;
  accessibilityLabel: string;
  tilt: number;
  expiresAt: number;
  sticker?: BalanceWidgetSticker;
};

export type BalanceWidgetSnapshot = {
  state: BalanceWidgetState;
  title: string;
  rows: BalanceWidgetRow[];
  message: string;
  palette: WidgetPalette;
  refreshMessage: string;
  url: string;
};

export type BalanceWidgetEntry = {
  source: BalanceScoreSource;
  reading: BalanceReading;
  expiresAt: number;
};

export const BALANCE_WIDGET_URL = widgetActionUrl(WIDGET_ACTIONS.BalanceScores);

const NEUTRAL_TITLE = 'Musclog';

export const INITIAL_BALANCE_SNAPSHOT: BalanceWidgetSnapshot = {
  state: 'stale',
  title: NEUTRAL_TITLE,
  rows: [],
  message: 'Open Musclog to refresh',
  palette: INITIAL_WIDGET_PALETTE,
  refreshMessage: 'Open Musclog to refresh',
  url: BALANCE_WIDGET_URL,
};

export function buildBalanceWidgetSnapshot({
  entries,
  palette,
  locale,
  translate,
}: {
  entries: readonly BalanceWidgetEntry[];
  palette: WidgetPalette;
  locale: string;
  translate: Translate;
}): BalanceWidgetSnapshot {
  const rows = entries.map(({ source, reading, expiresAt }): BalanceWidgetRow => {
    const { labelKey, titleKey, outOfKey, tilt } = BALANCE_SCORE_COPY[source];
    const base = { key: source, label: translate(labelKey), tilt, expiresAt };
    if (reading.kind === 'note') {
      const note = translate(reading.noteKey);

      return {
        ...base,
        kind: 'note',
        score: '',
        caption: note,
        accessibilityLabel: `${translate(titleKey)}: ${note}`,
      };
    }

    const score = formatAppInteger(locale, Math.round(reading.score));
    const band = translate(reading.bandKey);
    const outOf = translate(outOfKey, { max: formatAppInteger(locale, 100) });

    return {
      ...base,
      kind: 'score',
      score,
      caption: band,
      accessibilityLabel: `${translate(titleKey)}: ${score} ${outOf}, ${band}`,
    };
  });

  return {
    state: rows.length > 0 ? 'ready' : 'private',
    title: NEUTRAL_TITLE,
    rows,
    message: rows.length > 0 ? '' : translate('widgets.balance.tapToOpen'),
    palette,
    refreshMessage: translate('widgets.refresh'),
    url: BALANCE_WIDGET_URL,
  };
}

export function expiredBalanceWidgetSnapshot(
  snapshot: BalanceWidgetSnapshot,
  atMs: number
): BalanceWidgetSnapshot {
  if (snapshot.state !== 'ready') {
    return snapshot;
  }

  if (snapshot.rows.every((row) => row.expiresAt <= atMs)) {
    return { ...snapshot, state: 'stale', rows: [], message: snapshot.refreshMessage };
  }

  return {
    ...snapshot,
    rows: snapshot.rows.map((row) =>
      row.expiresAt > atMs
        ? row
        : {
            ...row,
            kind: 'note',
            score: '',
            caption: snapshot.refreshMessage,
            accessibilityLabel: `${row.label}: ${snapshot.refreshMessage}`,
          }
    ),
  };
}

export function balanceWidgetTimeline(snapshot: BalanceWidgetSnapshot, date: Date) {
  const now = date.getTime();
  const expiries = snapshot.rows.map((row) => row.expiresAt).filter((time) => time > now);

  return [now, ...new Set(expiries)]
    .sort((left, right) => left - right)
    .map((time) => ({
      date: new Date(time),
      props: expiredBalanceWidgetSnapshot(snapshot, time),
    }));
}
