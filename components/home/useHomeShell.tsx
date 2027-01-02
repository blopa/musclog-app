import { useRouter } from 'expo-router';
import { useEffect, useMemo } from 'react';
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
import { useFoodDay } from '@/hooks/useFoodDay';
import { useNutritionLogs } from '@/hooks/useNutritionLogs';
import { useSettings } from '@/hooks/useSettings';
import { useWorkoutHistory } from '@/hooks/useWorkoutHistory';
import { refreshDailyStepsIfStale } from '@/services/dailyStepsRefresh';
import { localCalendarDayDate } from '@/utils/calendarDate';
import { runEntryOnboardingRedirect } from '@/utils/entryOnboardingRedirect';
import { inBackground } from '@/utils/inBackground';

export function useHomeShell() {
  const router = useRouter();
  const { trackingFocus, homeSummaryCard, showHomeSteps } = useSettings();
  const { tdee: currentTdee, planDefaults: nutritionGoalsDefaults } = useEmpiricalTDEE();
  const { openCamera } = useSmartCamera();
  const { isLocked, runWhenUnlocked } = useAppLock();
  const nutritionLocked = isLocked('nutrition');
  const workoutLocked = isLocked('workout');
  const { triggerConfetti, showConfetti } = useConfettiTrigger();

  const { todayMs: todayStartMs } = useFoodDay();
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
  const {
    workouts,
    isLoading: isLoadingRecentWorkouts,
    refresh: refreshRecentWorkouts,
  } = useWorkoutHistory({
    initialLimit: 2,
    groupByMonth: false,
    visible: sections.workouts && !workoutLocked,
    skipPRDetection: true,
  });

  const modals = useHomeModals({
    onWorkoutDeleted: refreshRecentWorkouts,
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

  useEffect(() => {
    if (isStaticExport) {
      return;
    }

    const appSub = AppState.addEventListener('change', (next) => {
      if (next === 'active') {
        void refreshDailyStepsIfStale();
      }
    });

    return () => appSub.remove();
  }, []);

  useEffect(() => {
    if (Platform.OS !== 'web') {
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
  }, [router, triggerConfetti]);

  const homeActionHandlers: Record<HomeActionKey, () => void> = {
    start_workout: () => runWhenUnlocked('workout', () => router.navigate('/app/workout/workouts')),
    track_food: open.addFood,
    scan_barcode: () =>
      runWhenUnlocked('nutrition', () =>
        openCamera({ mode: 'barcode-scan', showBarcodeTextSearch: true })
      ),
    ai_photo: () => runWhenUnlocked('nutrition', () => openCamera({ mode: 'ai-meal-photo' })),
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
    onSeeAllFoods: () => runWhenUnlocked('nutrition', () => router.navigate('/app/nutrition/food')),
    onSelectFoodEntry: open.foodEntry,
    onOpenWorkoutHistory: open.workoutHistory,
    onStartWorkout: () =>
      runWhenUnlocked('workout', () => router.navigate('/app/workout/workouts')),
    onSelectWorkout: open.workout,
  };

  return { showConfetti, today, bodyProps, modals };
}
