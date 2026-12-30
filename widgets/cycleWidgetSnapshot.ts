import { formatAppInteger } from 'platework/src/utils/formatAppNumber';

import type { AppLockScope } from '@/constants/settings';
import { isAreaLockProtected } from '@/utils/appLockState';
import { localNextDayStartMsFromDate } from '@/utils/calendarDate';

// eslint-disable-next-line no-relative-import-paths/no-relative-import-paths -- Expo's initial-layout registry stubs project aliases.
import { WIDGET_ACTIONS, widgetActionUrl } from '../constants/widgetDeepLinks';
import { INITIAL_WIDGET_PALETTE, type WidgetPalette, type WidgetSticker } from './widgetSnapshot';

export type CycleWidgetState = 'day' | 'private' | 'stale';

export type CycleWidgetSnapshot = {
  state: CycleWidgetState;
  title: string;
  value: string;
  caption: string;
  palette: WidgetPalette;
  refreshMessage: string;
  url: string;
  /** The day drawn as a sticker picture; only Android with a plated skin has one. */
  sticker?: WidgetSticker;
  expiresAt?: number;
};

export type CycleWidgetInputs = {
  lockScopes: readonly AppLockScope[];
  elapsedDay: number | null;
};

export const CYCLE_WIDGET_URL = widgetActionUrl(WIDGET_ACTIONS.Cycle);

const NEUTRAL_TITLE = 'Musclog';

export const INITIAL_CYCLE_SNAPSHOT: CycleWidgetSnapshot = {
  state: 'stale',
  title: NEUTRAL_TITLE,
  value: '',
  caption: 'Open Musclog to refresh',
  palette: INITIAL_WIDGET_PALETTE,
  refreshMessage: 'Open Musclog to refresh',
  url: CYCLE_WIDGET_URL,
};

export function cycleWidgetMayShowDay(lockScopes: readonly AppLockScope[]): boolean {
  return !isAreaLockProtected(lockScopes, 'cycle');
}

export function buildCycleWidgetSnapshot({
  inputs,
  date,
  palette,
  locale,
  translate,
}: {
  inputs: CycleWidgetInputs;
  date: Date;
  palette: WidgetPalette;
  locale: string;
  translate: (key: string) => string;
}): CycleWidgetSnapshot {
  const refreshMessage = translate('widgets.refresh');
  const base = { title: NEUTRAL_TITLE, value: '', palette, refreshMessage, url: CYCLE_WIDGET_URL };
  if (!cycleWidgetMayShowDay(inputs.lockScopes)) {
    return { ...base, state: 'private', caption: translate('widgets.cycle.privateCaption') };
  }

  if (inputs.elapsedDay == null) {
    return { ...base, state: 'stale', caption: refreshMessage };
  }

  return {
    ...base,
    state: 'day',
    value: formatAppInteger(locale, inputs.elapsedDay),
    caption: translate('widgets.cycle.day'),
    expiresAt: localNextDayStartMsFromDate(date),
  };
}

export function expiredCycleWidgetSnapshot(snapshot: CycleWidgetSnapshot): CycleWidgetSnapshot {
  if (snapshot.state !== 'day') {
    return snapshot;
  }

  const { sticker: _sticker, ...rest } = snapshot;

  return { ...rest, state: 'stale', value: '', caption: snapshot.refreshMessage };
}
