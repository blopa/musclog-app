import { widgetsDirectory } from 'expo-widgets';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { AppState, Platform } from 'react-native';

import { useThemeContext } from '@/context/ThemeContext';
import { waitForDbReady } from '@/database/dbReady';
import { NutritionGoalService } from '@/database/services/NutritionGoalService';
import { NutritionService } from '@/database/services/NutritionService';
import { NutritionTargetService } from '@/database/services/NutritionTargetService';
import { useLocalToday } from '@/hooks/useLocalToday';
import { useSettings } from '@/hooks/useSettings';
import { localNextDayStartMsFromDate } from '@/utils/calendarDate';
import { handleError } from '@/utils/handleError';
import { widgetEvents } from '@/utils/widgetEvents';

import ActivityHeatmapWidget from './ActivityHeatmapWidget';
import { loadActivityWidgetDays, subscribeToActivityChanges } from './activityWidgetData';
import {
  buildActivityWidgetSnapshot,
  expiredActivityWidgetSnapshot,
} from './activityWidgetSnapshot';
import { copyCameraArtwork } from './cameraArtwork';
import CycleWidget from './CycleWidget';
import { loadCycleWidgetInputs, subscribeToCycleChanges } from './cycleWidgetData';
import {
  buildCycleWidgetSnapshot,
  type CycleWidgetInputs,
  expiredCycleWidgetSnapshot,
} from './cycleWidgetSnapshot';
import NutritionWidget from './NutritionWidget';
import SmartCameraWidget from './SmartCameraWidget';
import { createWidgetRefreshQueue } from './widgetRefreshQueue';
import {
  buildNutritionWidgetSnapshot,
  CAMERA_WIDGET_URL,
  expiredWidgetSnapshot,
  widgetPalette,
} from './widgetSnapshot';

const UNREADABLE_CYCLE_INPUTS: CycleWidgetInputs = { lockScopes: ['app'], elapsedDay: null };

async function readCycleInputs(): Promise<CycleWidgetInputs> {
  try {
    return await loadCycleWidgetInputs();
  } catch (error) {
    handleError(error, 'widgets.cycle', { showSnackbar: false });
    return UNREADABLE_CYCLE_INPUTS;
  }
}

type DailyWidget<T> = {
  updateSnapshot: (props: T) => void;
  updateTimeline: (entries: { date: Date; props: T }[]) => void;
};

/**
 * iOS keeps a timeline, so it also gets the entry that replaces today's figures at midnight;
 * Android has no timeline and is refreshed again by the day change.
 */
function publishDaily<T>(
  widget: DailyWidget<T>,
  date: Date,
  snapshot: T,
  expire: (snapshot: T) => T
) {
  if (Platform.OS === 'ios') {
    widget.updateTimeline([
      { date, props: snapshot },
      { date: new Date(localNextDayStartMsFromDate(date)), props: expire(snapshot) },
    ]);
  } else {
    widget.updateSnapshot(snapshot);
  }
}

let cameraImage: Promise<string> | undefined;

function sharedCameraImage(): Promise<string> {
  cameraImage ??= (
    widgetsDirectory ? copyCameraArtwork(widgetsDirectory) : Promise.resolve('')
  ).catch((error) => {
    cameraImage = undefined;
    handleError(error, 'widgets.cameraArtwork', { showSnackbar: false });
    return '';
  });

  return cameraImage;
}

export function WidgetSync() {
  const { theme } = useThemeContext();
  const { isLoading, appLockScopes, energyUnit } = useSettings();
  const { i18n, t } = useTranslation();
  const today = useLocalToday();
  const locale = i18n.resolvedLanguage ?? i18n.language;

  useEffect(() => {
    if (isLoading) {
      return;
    }

    const palette = widgetPalette(theme.colors);
    const report = (error: unknown) => {
      handleError(error, 'widgets.refresh', { showSnackbar: false });
    };

    const buildQueues = () => ({
      nutrition: createWidgetRefreshQueue(
        async () => {
          await waitForDbReady();
          const date = new Date();
          const [nutrients, goal] = await Promise.all([
            NutritionService.getDailyNutrients(date),
            NutritionGoalService.getGoalForDate(date),
          ]);
          const resolved = goal
            ? ((await NutritionTargetService.resolve(goal, date)) ?? goal)
            : null;
          return {
            date,
            snapshot: buildNutritionWidgetSnapshot({
              date,
              nutrients,
              goal: resolved,
              palette,
              locale,
              translate: (key) => t(key),
              energyUnit,
            }),
          };
        },
        ({ date, snapshot }) =>
          publishDaily(NutritionWidget, date, snapshot, expiredWidgetSnapshot),
        report
      ),
      cycle: createWidgetRefreshQueue(
        async () => {
          await waitForDbReady();
          return {
            date: new Date(),
            snapshot: buildCycleWidgetSnapshot({
              inputs: await readCycleInputs(),
              palette,
              locale,
              translate: (key) => t(key),
            }),
          };
        },
        ({ date, snapshot }) =>
          publishDaily(CycleWidget, date, snapshot, expiredCycleWidgetSnapshot),
        report
      ),
      activity: createWidgetRefreshQueue(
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
          publishDaily(ActivityHeatmapWidget, date, snapshot, expiredActivityWidgetSnapshot),
        report
      ),
      camera: createWidgetRefreshQueue(
        sharedCameraImage,
        (imageUri) =>
          SmartCameraWidget.updateSnapshot({
            label: t('widgets.smartCamera'),
            palette,
            imageUri,
            url: CAMERA_WIDGET_URL,
          }),
        report
      ),
    });

    let queues = buildQueues();

    const refresh = () => {
      void queues.nutrition.refresh();
      void queues.cycle.refresh();
      void queues.activity.refresh();
      void queues.camera.refresh();
    };

    const disposeQueues = (target: ReturnType<typeof buildQueues>) => {
      target.nutrition.dispose();
      target.cycle.dispose();
      target.activity.dispose();
      target.camera.dispose();
    };

    const unsubscribe = widgetEvents.onNutritionWidgetUpdate(() => {
      void queues.nutrition.refresh();
    });
    const unsubscribeCycle = subscribeToCycleChanges(() => {
      void queues.cycle.refresh();
    });
    const unsubscribeActivity = subscribeToActivityChanges(() => {
      void queues.activity.refresh();
    });
    const unsubscribeReset = widgetEvents.onReset(() => {
      disposeQueues(queues);
      queues = buildQueues();
    });
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        refresh();
      }
    });
    refresh();

    return () => {
      disposeQueues(queues);
      unsubscribe();
      unsubscribeCycle();
      unsubscribeActivity();
      unsubscribeReset();
      subscription.remove();
    };
  }, [isLoading, locale, t, theme, today, appLockScopes, energyUnit]);

  return null;
}
