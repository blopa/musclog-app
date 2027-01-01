import { widgetsDirectory } from 'expo-widgets';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { AppState, Platform } from 'react-native';

import { useThemeContext } from '@/context/ThemeContext';
import { waitForDbReady } from '@/database/dbReady';
import { NutritionGoalService } from '@/database/services/NutritionGoalService';
import { NutritionService } from '@/database/services/NutritionService';
import { NutritionTargetService } from '@/database/services/NutritionTargetService';
import { useFoodToday } from '@/hooks/useFoodToday';
import { useIntakeMask } from '@/hooks/useIntakeMask';
import { useLocalToday } from '@/hooks/useLocalToday';
import { useSettings } from '@/hooks/useSettings';
import { localNextDayStartMsFromDate } from '@/utils/calendarDate';
import { foodDayEndMs, foodToday } from '@/utils/foodDay';
import { handleError } from '@/utils/handleError';
import { widgetEvents } from '@/utils/widgetEvents';

import ActivityHeatmapWidget from './ActivityHeatmapWidget';
import { loadActivityWidgetDays, subscribeToActivityChanges } from './activityWidgetData';
import {
  buildActivityWidgetSnapshot,
  expiredActivityWidgetSnapshot,
} from './activityWidgetSnapshot';
import BalanceScoresWidget from './BalanceScoresWidget';
import { loadBalanceWidgetEntries, subscribeToBalanceChanges } from './balanceWidgetData';
import {
  type BalanceWidgetEntry,
  type BalanceWidgetSnapshot,
  balanceWidgetTimeline,
  buildBalanceWidgetSnapshot,
} from './balanceWidgetSnapshot';
import { copyShortcutArtwork, type ShortcutArtwork } from './cameraArtwork';
import CycleWidget from './CycleWidget';
import { loadCycleWidgetInputs, subscribeToCycleChanges } from './cycleWidgetData';
import {
  buildCycleWidgetSnapshot,
  type CycleWidgetInputs,
  expiredCycleWidgetSnapshot,
} from './cycleWidgetSnapshot';
import LogFoodWidget from './LogFoodWidget';
import NutritionCompactWidget from './NutritionCompactWidget';
import NutritionWidget from './NutritionWidget';
import {
  pruneStickers,
  withCycleSticker,
  withNutritionSticker,
  withScoreStickers,
} from './scoreStickers';
import SmartCameraWidget from './SmartCameraWidget';
import { createWidgetRefreshQueue } from './widgetRefreshQueue';
import {
  buildNutritionWidgetSnapshot,
  CAMERA_WIDGET_URL,
  expiredWidgetSnapshot,
  LOG_FOOD_WIDGET_URL,
  widgetPalette,
} from './widgetSnapshot';

function reportRefreshError(error: unknown) {
  handleError(error, 'widgets.refresh', { showSnackbar: false });
}

const UNREADABLE_CYCLE_INPUTS: CycleWidgetInputs = { lockScopes: ['app'], elapsedDay: null };

async function readCycleInputs(): Promise<CycleWidgetInputs> {
  try {
    return await loadCycleWidgetInputs();
  } catch (error) {
    handleError(error, 'widgets.cycle', { showSnackbar: false });
    return UNREADABLE_CYCLE_INPUTS;
  }
}

async function readBalanceEntries(date: Date): Promise<BalanceWidgetEntry[]> {
  try {
    return await loadBalanceWidgetEntries(date);
  } catch (error) {
    handleError(error, 'widgets.balance', { showSnackbar: false });
    return [];
  }
}

const stickerDirectory = Platform.OS === 'android' ? widgetsDirectory : null;

function publishBalance(date: Date, snapshot: BalanceWidgetSnapshot) {
  if (Platform.OS === 'ios') {
    BalanceScoresWidget.updateTimeline(balanceWidgetTimeline(snapshot, date));
  } else {
    BalanceScoresWidget.updateSnapshot(snapshot);
    if (stickerDirectory) {
      pruneStickers(
        'balance',
        snapshot.rows.map((row) => row.sticker),
        stickerDirectory
      );
    }
  }
}

type DailyWidget<T> = {
  updateSnapshot: (props: T) => void;
  updateTimeline: (entries: { date: Date; props: T }[]) => void;
};

/**
 * iOS keeps a timeline, so it also gets the entry that replaces today's figures when the day ends;
 * Android has no timeline and is refreshed again by the day change.
 */
function publishDaily<T>(
  widget: DailyWidget<T>,
  date: Date,
  endsAt: number,
  snapshot: T,
  expire: (snapshot: T) => T
) {
  if (Platform.OS === 'ios') {
    widget.updateTimeline([
      { date, props: snapshot },
      { date: new Date(endsAt), props: expire(snapshot) },
    ]);
  } else {
    widget.updateSnapshot(snapshot);
  }
}

type ShortcutArtworks = Awaited<ReturnType<typeof copyShortcutArtwork>>;

const NO_ARTWORK: ShortcutArtwork = { imageUri: '' };
let shortcutArtwork: Promise<ShortcutArtworks> | undefined;

function sharedShortcutArtwork(): Promise<ShortcutArtworks> {
  shortcutArtwork ??= (
    widgetsDirectory && Platform.OS === 'android'
      ? copyShortcutArtwork(widgetsDirectory)
      : Promise.resolve({ camera: NO_ARTWORK, logFood: NO_ARTWORK })
  ).catch((error) => {
    shortcutArtwork = undefined;
    handleError(error, 'widgets.cameraArtwork', { showSnackbar: false });
    return { camera: NO_ARTWORK, logFood: NO_ARTWORK };
  });

  return shortcutArtwork;
}

export function WidgetSync() {
  const { theme } = useThemeContext();
  const { isLoading, appLockScopes, energyUnit } = useSettings();
  const intake = useIntakeMask();
  const { i18n, t } = useTranslation();
  const today = useLocalToday();
  const foodTodayStart = useFoodToday();
  const locale = i18n.resolvedLanguage ?? i18n.language;

  useEffect(() => {
    if (isLoading) {
      return;
    }

    const palette = widgetPalette(theme.colors, theme.skin);

    const nutritionQueue = createWidgetRefreshQueue(
      async () => {
        await waitForDbReady();
        const date = foodToday();
        const [nutrients, goal] = await Promise.all([
          NutritionService.getDailyNutrients(date),
          NutritionGoalService.getGoalForDate(date),
        ]);
        const resolved = goal ? ((await NutritionTargetService.resolve(goal, date)) ?? goal) : null;

        const snapshot = buildNutritionWidgetSnapshot({
          date,
          nutrients,
          goal: resolved,
          palette,
          locale,
          translate: (key) => t(key),
          energyUnit,
          hideAmounts: intake.isHidden,
        });

        return {
          date,
          snapshot: stickerDirectory
            ? await withNutritionSticker(snapshot, stickerDirectory)
            : snapshot,
        };
      },
      ({ date, snapshot }) => {
        const endsAt = foodDayEndMs(date);
        publishDaily(NutritionWidget, date, endsAt, snapshot, expiredWidgetSnapshot);
        publishDaily(NutritionCompactWidget, date, endsAt, snapshot, expiredWidgetSnapshot);
        if (stickerDirectory) {
          pruneStickers('nutrition', [snapshot.sticker], stickerDirectory);
        }
      },
      reportRefreshError
    );

    const cycleQueue = createWidgetRefreshQueue(
      async () => {
        await waitForDbReady();
        const date = new Date();
        const snapshot = buildCycleWidgetSnapshot({
          inputs: await readCycleInputs(),
          date,
          palette,
          locale,
          translate: (key) => t(key),
        });

        return {
          date,
          snapshot: stickerDirectory
            ? await withCycleSticker(snapshot, stickerDirectory)
            : snapshot,
        };
      },
      ({ date, snapshot }) => {
        publishDaily(
          CycleWidget,
          date,
          localNextDayStartMsFromDate(date),
          snapshot,
          expiredCycleWidgetSnapshot
        );
        if (stickerDirectory) {
          pruneStickers('cycle', [snapshot.sticker], stickerDirectory);
        }
      },
      reportRefreshError
    );

    const activityQueue = createWidgetRefreshQueue(
      async () => {
        await waitForDbReady();
        const date = new Date();
        return {
          date,
          snapshot: buildActivityWidgetSnapshot({
            date,
            days: await loadActivityWidgetDays(date),
            palette,
            translate: t,
          }),
        };
      },
      ({ date, snapshot }) =>
        publishDaily(
          ActivityHeatmapWidget,
          date,
          localNextDayStartMsFromDate(date),
          snapshot,
          expiredActivityWidgetSnapshot
        ),
      reportRefreshError
    );

    const balanceQueue = createWidgetRefreshQueue(
      async () => {
        await waitForDbReady();
        const date = new Date();
        const snapshot = buildBalanceWidgetSnapshot({
          entries: await readBalanceEntries(date),
          palette,
          locale,
          translate: t,
        });

        return {
          date,
          snapshot: stickerDirectory
            ? await withScoreStickers(snapshot, stickerDirectory)
            : snapshot,
        };
      },
      ({ date, snapshot }) => publishBalance(date, snapshot),
      reportRefreshError
    );

    const queues = [nutritionQueue, cycleQueue, activityQueue, balanceQueue];
    const refresh = () => {
      queues.forEach((queue) => void queue.refresh());
    };

    const dispose = () => {
      queues.forEach((queue) => queue.dispose());
    };

    const unsubscribe = widgetEvents.onNutritionWidgetUpdate(() => {
      void nutritionQueue.refresh();
    });
    const unsubscribeCycle = subscribeToCycleChanges(() => {
      void cycleQueue.refresh();
    });
    const unsubscribeActivity = subscribeToActivityChanges(() => {
      void activityQueue.refresh();
    });
    const unsubscribeBalance = subscribeToBalanceChanges(() => {
      void balanceQueue.refresh();
    });
    const unsubscribeReset = widgetEvents.onReset(() => queues.forEach((queue) => queue.reset()));
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        refresh();
      }
    });
    refresh();

    return () => {
      dispose();
      unsubscribe();
      unsubscribeCycle();
      unsubscribeActivity();
      unsubscribeBalance();
      unsubscribeReset();
      subscription.remove();
    };
  }, [
    isLoading,
    locale,
    t,
    theme,
    today,
    foodTodayStart,
    appLockScopes,
    energyUnit,
    intake.isHidden,
  ]);

  useEffect(() => {
    if (isLoading) {
      return;
    }

    const palette = widgetPalette(theme.colors, theme.skin);
    const shortcutQueue = createWidgetRefreshQueue(
      sharedShortcutArtwork,
      ({ camera, logFood }) => {
        SmartCameraWidget.updateSnapshot({
          label: t('widgets.smartCamera'),
          palette,
          ...camera,
          url: CAMERA_WIDGET_URL,
        });
        LogFoodWidget.updateSnapshot({
          label: t('widgets.logFood'),
          palette,
          ...logFood,
          url: LOG_FOOD_WIDGET_URL,
        });
      },
      reportRefreshError
    );

    const unsubscribeReset = widgetEvents.onReset(() => shortcutQueue.reset());
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        void shortcutQueue.refresh();
      }
    });
    void shortcutQueue.refresh();

    return () => {
      shortcutQueue.dispose();
      unsubscribeReset();
      subscription.remove();
    };
  }, [isLoading, locale, t, theme]);

  return null;
}
