import { mixHex } from 'platework/theme/color';

import { ACTIVITY_HEATMAP_SOURCES, type ActivityHeatmapSource } from '@/constants/settings';
import type { ActivityHeatmapDay } from '@/utils/activityHeatmap';
import { ACTIVITY_LEVEL_OPACITY, buildActivityStrip } from '@/utils/activityHeatmap';
import { ACTIVITY_SOURCES } from '@/utils/activityHeatmapData';
import { localNextDayStartMsFromDate } from '@/utils/calendarDate';
import type { Translate } from '@/utils/translate';

// eslint-disable-next-line no-relative-import-paths/no-relative-import-paths -- Expo's initial-layout registry stubs project aliases.
import { WIDGET_ACTIONS, widgetActionUrl } from '../constants/widgetDeepLinks';
import { INITIAL_WIDGET_PALETTE, widgetColorWithAlpha, type WidgetPalette } from './widgetSnapshot';

export type ActivityWidgetState = 'ready' | 'stale';

export type ActivityWidgetRow = {
  key: ActivityHeatmapSource;
  label: string;
  levels: number[];
};

export type ActivityWidgetSnapshot = {
  state: ActivityWidgetState;
  title: string;
  rows: ActivityWidgetRow[];
  /** The flat look uses alpha; Plated uses opaque blends for the individual cells. */
  levelColors: string[];
  palette: WidgetPalette;
  refreshMessage: string;
  url: string;
  expiresAt?: number;
};

export const ACTIVITY_WIDGET_DAYS = 30;

export const ACTIVITY_WIDGET_URL = widgetActionUrl(WIDGET_ACTIONS.ActivityHeatmap);

export const INITIAL_ACTIVITY_SNAPSHOT: ActivityWidgetSnapshot = {
  state: 'stale',
  title: 'Musclog',
  rows: [],
  levelColors: [],
  palette: INITIAL_WIDGET_PALETTE,
  refreshMessage: 'Open Musclog to refresh',
  url: ACTIVITY_WIDGET_URL,
};

export function activityLevelColors(palette: WidgetPalette): string[] {
  const plated = palette.retro?.activity;
  if (plated) {
    return [
      plated.emptyFill,
      ...([1, 2, 3, 4] as const).map((level) =>
        mixHex(plated.emptyFill, plated.activeFill, ACTIVITY_LEVEL_OPACITY[level])
      ),
    ];
  }

  return ([0, 1, 2, 3, 4] as const).map((level) =>
    level === 0
      ? palette.track
      : widgetColorWithAlpha(palette.accent, ACTIVITY_LEVEL_OPACITY[level])
  );
}

export function buildActivityWidgetSnapshot({
  date,
  days,
  palette,
  translate,
}: {
  date: Date;
  days: Record<ActivityHeatmapSource, ActivityHeatmapDay[]>;
  palette: WidgetPalette;
  translate: Translate;
}): ActivityWidgetSnapshot {
  return {
    state: 'ready',
    title: translate('home.heatmaps.lastDays', { count: ACTIVITY_WIDGET_DAYS }),
    rows: ACTIVITY_HEATMAP_SOURCES.map((key) => ({
      key,
      label: translate(ACTIVITY_SOURCES[key].titleKey),
      levels: buildActivityStrip({
        days: days[key],
        endDate: date,
        dayCount: ACTIVITY_WIDGET_DAYS,
        maxValue: ACTIVITY_SOURCES[key].maxValue,
      }).cells.map((cell) => cell.level),
    })),
    levelColors: activityLevelColors(palette),
    palette,
    refreshMessage: translate('widgets.refresh'),
    url: ACTIVITY_WIDGET_URL,
    expiresAt: localNextDayStartMsFromDate(date),
  };
}

export function expiredActivityWidgetSnapshot(
  snapshot: ActivityWidgetSnapshot
): ActivityWidgetSnapshot {
  if (snapshot.state !== 'ready') {
    return snapshot;
  }

  return {
    ...snapshot,
    rows: snapshot.rows.map((row) => ({ ...row, levels: [...row.levels.slice(1), 0] })),
  };
}
