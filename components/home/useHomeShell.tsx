import * as ExpoLinking from 'expo-linking';
import { useRootNavigationState, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, Platform } from 'react-native';

import { type HomeBodyProps } from '@/components/home/HomeBody';
import { useHomeModals } from '@/components/home/HomeModals';
import { homeSections } from '@/components/home/homeSections';
import { type HomeActionKey } from '@/constants/homeActions';
import { isStaticExport } from '@/constants/platform';
import { useAppLock } from '@/context/AppLockContext';
import { ConfettiActivity } from '@/context/ConfettiInteractionsContext';
import { useSmartCamera } from '@/context/SmartCameraContext';
import { useConfettiTrigger } from '@/hooks/useConfettiTrigger';
import { useDailyNutritionSummary } from '@/hooks/useDailyNutritionSummary';
import { useEmpiricalTDEE } from '@/hooks/useEmpiricalTDEE';
import { useLocalToday } from '@/hooks/useLocalToday';
import { useNutritionLogs } from '@/hooks/useNutritionLogs';
import { useSettings } from '@/hooks/useSettings';
import { useWorkoutHistory } from '@/hooks/useWorkoutHistory';
import { refreshDailyStepsIfStale } from '@/services/dailyStepsRefresh';
import { localCalendarDayDate } from '@/utils/calendarDate';
import { runEntryOnboardingRedirect } from '@/utils/entryOnboardingRedirect';
import { inBackground } from '@/utils/inBackground';

declare global {
  var __PENDING_WIDGET_ACTION: string | undefined;
}

export function useHomeShell() {
  const [widgetCameraLaunch] = useState(() => global.__PENDING_WIDGET_ACTION === 'open-camera');
  const router = useRouter();
  const { trackingFocus, homeSummaryCard, showHomeSteps } = useSettings();
  const { tdee: currentTdee, planDefaults: nutritionGoalsDefaults } = useEmpiricalTDEE();
  const { openCamera } = useSmartCamera();
  const { isLocked, pending: lockPending, unlock } = useAppLock();
  const nutritionLocked = isLocked('nutrition');
  const workoutLocked = isLocked('workout');
  const { triggerConfetti, showConfetti } = useConfettiTrigger();
  const navigationState = useRootNavigationState();
  const lastDrainedCameraAtRef = useRef(0);

  const requireUnlocked = useCallback(
    (area: 'nutrition' | 'workout', action: () => void) => {
      if (!isLocked(area)) {
        action();
        return;
      }

      void unlock().then((ok) => {
        if (ok) {
          action();
        }
      });
    },
    [isLocked, unlock]
  );

  const todayStartMs = useLocalToday();
  const today = useMemo(() => localCalendarDayDate(new Date(todayStartMs)), [todayStartMs]);
  const sections = homeSections(trackingFocus, homeSummaryCard, showHomeSteps);

  const dailySummary = useDailyNutritionSummary({
    date: today,
    visible: sections.needsDailyNutrition && !nutritionLocked,
  });
  const {
    recentNutritionLogs,
    isLoading: isLoadingRecentFoods,
    refresh: refreshRecentNutritionLogs,
  } = useNutritionLogs({
    mode: 'recent-logs',
    date: today,
    visible: sections.food && !nutritionLocked,
  });
  const { workouts, isLoading: isLoadingRecentWorkouts } = useWorkoutHistory({
    initialLimit: 2,
    groupByMonth: false,
    visible: sections.workouts && !workoutLocked,
    skipPRDetection: true,
  });

  const modals = useHomeModals({
    currentNutritionGoal: dailySummary.nutritionGoal,
    nutritionGoalsDefaults,
    triggerConfetti,
    onFoodLogged: () => {
      if (!sections.food || isLocked('nutrition')) {
        return;
      }

      inBackground(refreshRecentNutritionLogs(), 'HomeScreen.refreshRecentNutritionLogs');
      inBackground(dailySummary.refresh(), 'HomeScreen.refreshDailySummary');
    },
  });
  const { open } = modals;

  const drainWidgetAction = useCallback(() => {
    if (lockPending) {
      return;
    }

    const action = global.__PENDING_WIDGET_ACTION;
    if (!action) {
      return;
    }

    global.__PENDING_WIDGET_ACTION = undefined;
    if (action === 'open-camera') {
      lastDrainedCameraAtRef.current = Date.now();
      requireUnlocked('nutrition', () =>
        openCamera({ mode: 'barcode-scan', showBarcodeTextSearch: true })
      );
    }
  }, [lockPending, openCamera, requireUnlocked]);

  useEffect(() => {
    if (isStaticExport) {
      return;
    }

    const appSub = AppState.addEventListener('change', (next) => {
      if (next !== 'active') {
        return;
      }

      void refreshDailyStepsIfStale();

      // Drain pending widget action set by redirectSystemPath when Android
      // recreates the activity while the JS process is still alive (the
      // cold-start useEffect won't re-run because its deps haven't changed).
      drainWidgetAction();
    });

    return () => appSub.remove();
  }, [drainWidgetAction]);

  useEffect(() => {
    if (!navigationState?.key) {
      return;
    }

    drainWidgetAction();
  }, [navigationState?.key, drainWidgetAction]);

  useEffect(() => {
    if (Platform.OS !== 'web' || !navigationState?.key) {
      return;
    }

    inBackground(
      runEntryOnboardingRedirect(router, 'app.index.web', '/app').then((redirected) => {
        if (redirected === false) {
          triggerConfetti(ConfettiActivity.ONBOARDING_CONFIRMED);
        }
      }),
      'HomeScreen.runEntryOnboardingRedirect'
    );
  }, [navigationState?.key, router, triggerConfetti]);

  useEffect(() => {
    const handleUrl = ({ url }: { url: string }) => {
      const { queryParams } = ExpoLinking.parse(url);
      if (queryParams?.action === 'open-camera') {
        const hasPending = global.__PENDING_WIDGET_ACTION === 'open-camera';
        if (hasPending) {
          global.__PENDING_WIDGET_ACTION = undefined;
        } else if (Date.now() - lastDrainedCameraAtRef.current < 1000) {
          return;
        }

        if (lockPending) {
          global.__PENDING_WIDGET_ACTION = 'open-camera';
          return;
        }

        requireUnlocked('nutrition', () =>
          openCamera({ mode: 'barcode-scan', showBarcodeTextSearch: true })
        );
      } else if (queryParams?.action === 'open-nutrition') {
        router.navigate('/app/nutrition/food');
      }
    };

    const subscription = ExpoLinking.addEventListener('url', handleUrl);
    return () => subscription.remove();
  }, [lockPending, openCamera, requireUnlocked, router]);

  const homeActionHandlers: Record<HomeActionKey, () => void> = {
    start_workout: () => requireUnlocked('workout', () => router.navigate('/app/workout/workouts')),
    track_food: open.addFood,
    scan_barcode: () =>
      requireUnlocked('nutrition', () =>
        openCamera({ mode: 'barcode-scan', showBarcodeTextSearch: true })
      ),
    ai_photo: () => requireUnlocked('nutrition', () => openCamera({ mode: 'ai-meal-photo' })),
    my_meals: open.myMeals,
    add_note: () => router.navigate({ pathname: '/app/notes', params: { create: '1' } }),
    log_cardio: open.logCardio,
  };

  const bodyProps: HomeBodyProps = {
    sections,
    today,
    currentTdee,
    dailySummary,
    recentFoods: { entries: recentNutritionLogs, isLoading: isLoadingRecentFoods },
    recentWorkouts: { workouts, isLoading: isLoadingRecentWorkouts },
    homeActionHandlers,
    triggerConfetti,
    onOpenDailySummaryMenu: open.dailySummaryMenu,
    onOpenNutritionGoals: open.nutritionGoals,
    onOpenFitnessGoalsManagement: open.fitnessGoalsManagement,
    onOpenAddFood: open.addFood,
    onSeeAllFoods: () => requireUnlocked('nutrition', () => router.navigate('/app/nutrition/food')),
    onSelectFoodEntry: open.foodEntry,
    onOpenWorkoutHistory: open.workoutHistory,
    onStartWorkout: () =>
      requireUnlocked('workout', () => router.navigate('/app/workout/workouts')),
    onSelectWorkout: open.workout,
  };

  return { widgetCameraLaunch, showConfetti, today, bodyProps, modals };
}
