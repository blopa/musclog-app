import * as ExpoLinking from 'expo-linking';
import { useRootNavigationState, useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { AppState, Platform } from 'react-native';

import { type HomeBodyProps } from '@/components/home/HomeBody';
import { useHomeModals } from '@/components/home/HomeModals';
import { homeSections } from '@/components/home/homeSections';
import { type HomeActionKey } from '@/constants/homeActions';
import { isStaticExport } from '@/constants/platform';
import { ConfettiActivity } from '@/context/ConfettiInteractionsContext';
import { type CameraMode, useSmartCamera } from '@/context/SmartCameraContext';
import { useConfettiTrigger } from '@/hooks/useConfettiTrigger';
import { useDailyNutritionSummary } from '@/hooks/useDailyNutritionSummary';
import { useDefaultNutritionGoals } from '@/hooks/useDefaultNutritionGoals';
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

function drainPendingWidgetAction(
  openCamera: (opts: { mode: CameraMode; showBarcodeTextSearch?: boolean }) => void
) {
  const action = global.__PENDING_WIDGET_ACTION;
  if (!action) {
    return;
  }

  global.__PENDING_WIDGET_ACTION = undefined;
  if (action === 'open-camera') {
    openCamera({ mode: 'barcode-scan', showBarcodeTextSearch: true });
  }
}

export function useHomeShell() {
  const [widgetCameraLaunch] = useState(() => global.__PENDING_WIDGET_ACTION === 'open-camera');
  const router = useRouter();
  const { trackingFocus, homeSummaryCard, showHomeSteps } = useSettings();
  const { defaults: nutritionGoalsDefaults, planData } = useDefaultNutritionGoals();
  const { tdee: currentTdee } = useEmpiricalTDEE({
    fallbackValue: planData?.tdee ?? nutritionGoalsDefaults.totalCalories,
  });
  const { openCamera } = useSmartCamera();
  const { triggerConfetti, showConfetti } = useConfettiTrigger();
  const navigationState = useRootNavigationState();

  const todayStartMs = useLocalToday();
  const today = useMemo(() => localCalendarDayDate(new Date(todayStartMs)), [todayStartMs]);
  const sections = homeSections(trackingFocus, homeSummaryCard, showHomeSteps);

  const dailySummary = useDailyNutritionSummary({
    date: today,
    visible: sections.needsDailyNutrition,
  });
  const {
    recentNutritionLogs,
    isLoading: isLoadingRecentFoods,
    refresh: refreshRecentNutritionLogs,
  } = useNutritionLogs({ mode: 'recent-logs', date: today, visible: sections.food });
  const { workouts, isLoading: isLoadingRecentWorkouts } = useWorkoutHistory({
    initialLimit: 2,
    groupByMonth: false,
    visible: sections.workouts,
    skipPRDetection: true,
  });

  const modals = useHomeModals({
    currentNutritionGoal: dailySummary.nutritionGoal,
    nutritionGoalsDefaults,
    triggerConfetti,
    onFoodLogged: () => {
      if (!sections.food) {
        return;
      }

      inBackground(refreshRecentNutritionLogs(), 'HomeScreen.refreshRecentNutritionLogs');
      inBackground(dailySummary.refresh(), 'HomeScreen.refreshDailySummary');
    },
  });
  const { open } = modals;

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
      drainPendingWidgetAction(openCamera);
    });

    return () => appSub.remove();
  }, [openCamera]);

  useEffect(() => {
    if (!navigationState?.key) {
      return;
    }

    drainPendingWidgetAction(openCamera);
  }, [navigationState?.key, openCamera]);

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
        openCamera({ mode: 'barcode-scan', showBarcodeTextSearch: true });
      } else if (queryParams?.action === 'open-nutrition') {
        router.navigate('/app/nutrition/food');
      }
    };

    const subscription = ExpoLinking.addEventListener('url', handleUrl);
    return () => subscription.remove();
  }, [openCamera, router]);

  const homeActionHandlers: Record<HomeActionKey, () => void> = {
    start_workout: () => router.navigate('/app/workout/workouts'),
    track_food: open.addFood,
    scan_barcode: () => openCamera({ mode: 'barcode-scan', showBarcodeTextSearch: true }),
    ai_photo: () => openCamera({ mode: 'ai-meal-photo' }),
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
    onSeeAllFoods: () => router.navigate('/app/nutrition/food'),
    onSelectFoodEntry: open.foodEntry,
    onOpenWorkoutHistory: open.workoutHistory,
    onStartWorkout: () => router.navigate('/app/workout/workouts'),
    onSelectWorkout: open.workout,
  };

  return { widgetCameraLaunch, showConfetti, today, bodyProps, modals };
}
