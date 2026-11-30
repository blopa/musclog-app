import AsyncStorage from '@react-native-async-storage/async-storage';
import { focusManager } from '@tanstack/react-query';
import { useSegments } from 'expo-router';
import { useEffect } from 'react';
import { AppState, AppStateStatus, Platform } from 'react-native';

import { isStaticExport } from '@/constants/platform';
import {
  ALL_CONFETTI_ACTIVITIES,
  CONFETTI_ALL_DONE_SENTINEL,
  CONFETTI_INTERACTIONS_KEY,
  ConfettiActivity,
} from '@/context/ConfettiInteractionsContext';
import { runDatabaseBootSequence, stopDatabaseBootProgress } from '@/database/dbBootCoordinator';
import { waitForDbReady } from '@/database/dbReady';
import { ExerciseGoalService } from '@/database/services/ExerciseGoalService';
import { FoodPortionService } from '@/database/services/FoodPortionService';
import { MealService } from '@/database/services/MealService';
import { NutritionGoalService } from '@/database/services/NutritionGoalService';
import { NutritionService } from '@/database/services/NutritionService';
import { SettingsService } from '@/database/services/SettingsService';
import { WorkoutService } from '@/database/services/WorkoutService';
import i18n from '@/lang/lang';
import { enforceCloudAiAge } from '@/services/aiAccess';
import { recoverInterruptedCoachReply } from '@/services/coachReplyStream';
import { healthDataSyncService } from '@/services/healthDataSync';
import { refreshAllNotifications } from '@/services/notificationRefresh';
import { NotificationService } from '@/services/NotificationService';
import { checkPendingSupporter } from '@/services/supporter/supporterService';
import { getActiveWorkoutLogId, pruneWorkoutInsights } from '@/utils/activeWorkoutStorage';
import { captureBootException } from '@/utils/bootErrorReporting';
import { configureDailyTasks } from '@/utils/configureDailyTasks';
import {
  addNotificationResponseReceivedListener,
  getLastNotificationResponseAsync,
  handleNotificationResponse,
} from '@/utils/notifications';
import { isOnboardingCompleted } from '@/utils/onboardingService';

export function AppBoot() {
  const segments = useSegments();

  useEffect(() => {
    let cancelled = false;

    void runDatabaseBootSequence(() => cancelled);

    return () => {
      cancelled = true;
      stopDatabaseBootProgress();
    };
  }, []);

  useEffect(() => {
    if (isStaticExport) {
      return;
    }

    const isInsideWorkoutDomain = segments[0] === 'workout';
    if (!isInsideWorkoutDomain) {
      pruneWorkoutInsights().catch((err) =>
        captureBootException(err, 'WorkoutInsights.pruneOrphans')
      );
    }
  }, [segments]);

  useEffect(() => {
    if (isStaticExport) {
      return;
    }

    let cancelled = false;

    const fixPortionNames = async () => {
      try {
        await waitForDbReady();
        if (cancelled) {
          return;
        }

        const language = await SettingsService.getLanguage();
        if (!language || cancelled) {
          return;
        }

        if (i18n.language !== language) {
          await i18n.changeLanguage(language);
        }

        if (cancelled) {
          return;
        }

        await FoodPortionService.fixPortionNamesStoredAsI18nKeys();
      } catch (err) {
        captureBootException(err, 'FoodPortionService.fixPortionNamesStoredAsI18nKeys');
      }
    };

    void fixPortionNames();

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (Platform.OS === 'web' || isStaticExport) {
      return;
    }

    const notificationInit = NotificationService.configure()
      .then(async () => {
        const activeWorkoutLogId = await getActiveWorkoutLogId();
        if (!activeWorkoutLogId) {
          NotificationService.dismissActiveWorkoutNotification();
        }

        await waitForDbReady();

        await refreshAllNotifications();
      })
      .catch((err) => captureBootException(err, 'NotificationService.bootInit'));

    void Promise.all([
      waitForDbReady().then(() =>
        healthDataSyncService
          .syncFromHealthPlatform({ lookbackDays: 7, trigger: 'background' })
          // .catch((err) => captureBootException(err, 'HealthDataSync.bootSync'))
          // purposely error silently since the user choose to not allow it.
          .catch(() => undefined)
      ),
      // Before the daily insights, so a reply the app was closed on is settled first.
      waitForDbReady()
        .then(() => recoverInterruptedCoachReply())
        .catch((err) => captureBootException(err, 'recoverInterruptedCoachReply'))
        // Before the daily insights too, so nothing is sent for someone under 18.
        .then(() => enforceCloudAiAge())
        .catch((err) => captureBootException(err, 'enforceCloudAiAge'))
        .then(() => configureDailyTasks())
        .catch((err) => captureBootException(err, 'configureDailyTasks.bootStartup')),
      notificationInit,
    ]).catch((err) => captureBootException(err, 'AppBoot.nativeBootTasks'));
  }, []);

  useEffect(() => {
    if (Platform.OS === 'web' || isStaticExport) {
      return;
    }

    // A supporter purchase that never got a result (pending approval, the app closed during it) is
    // looked at again on start and on every return. With nothing pending this only reads storage.
    const check = () => {
      checkPendingSupporter().catch((err) => captureBootException(err, 'checkPendingSupporter'));
    };

    check();

    const subscription = AppState.addEventListener('change', (status) => {
      if (status === 'active') {
        check();
      }
    });

    return () => subscription.remove();
  }, []);

  useEffect(() => {
    if (Platform.OS === 'web') {
      return;
    }

    getLastNotificationResponseAsync()
      .then((response) => {
        if (response) {
          handleNotificationResponse(response);
        }
      })
      .catch((err: unknown) => captureBootException(err, 'NotificationService.coldStartResponse'));

    const subscription = addNotificationResponseReceivedListener(handleNotificationResponse);

    return () => subscription.remove();
  }, []);

  useEffect(() => {
    if (isStaticExport) {
      return;
    }

    const migrateConfettiInteractions = async () => {
      try {
        const [stored, onboardingDone] = await Promise.all([
          AsyncStorage.getItem(CONFETTI_INTERACTIONS_KEY),
          isOnboardingCompleted(),
        ]);

        if (stored !== null || !onboardingDone) {
          return;
        }

        await waitForDbReady();

        const [nutritionLogs, nutritionGoals, exerciseGoals, workoutHistory, meals] =
          await Promise.all([
            NutritionService.getNutritionLogsPaginated(1, 0),
            NutritionGoalService.getHistory(1),
            ExerciseGoalService.getGoalHistory(1, 0),
            WorkoutService.getWorkoutHistory(undefined, 1, 0),
            MealService.getMealsPaginated(1, 0),
          ]);

        const done = new Set<string>([
          ConfettiActivity.ONBOARDING_COMPLETED,
          ConfettiActivity.ONBOARDING_CONFIRMED,
        ]);

        if (nutritionLogs.length > 0) {
          done.add(ConfettiActivity.FIRST_NUTRITION_LOG);
        }

        if (nutritionGoals.length > 0) {
          done.add(ConfettiActivity.FIRST_MANUAL_NUTRITION_GOAL);
        }

        if (exerciseGoals.length > 0) {
          done.add(ConfettiActivity.FIRST_FITNESS_GOAL);
        }

        if (workoutHistory.length > 0) {
          done.add(ConfettiActivity.FIRST_WORKOUT_CREATED);
        }

        if (meals.length > 0) {
          done.add(ConfettiActivity.FIRST_MEAL_CREATED);
        }

        const pending = ALL_CONFETTI_ACTIVITIES.filter((a) => !done.has(a));

        await AsyncStorage.setItem(
          CONFETTI_INTERACTIONS_KEY,
          pending.length === 0 ? CONFETTI_ALL_DONE_SENTINEL : JSON.stringify(pending)
        );
      } catch (err) {
        captureBootException(err, 'AppBoot.migrateConfettiInteractions');
      }
    };

    void migrateConfettiInteractions();
  }, []);

  useEffect(() => {
    if (isStaticExport) {
      return;
    }

    function onAppStateChange(status: AppStateStatus) {
      if (Platform.OS !== 'web') {
        focusManager.setFocused(status === 'active');
      }

      // Reminders are one-offs laid out over the next days, so each foreground tops the window up
      // (and applies a pause or quiet hours that changed since).
      if (status === 'active' && Platform.OS !== 'web') {
        void waitForDbReady()
          .then(() => refreshAllNotifications())
          .catch(() => undefined);
      }
    }

    const subscription = AppState.addEventListener('change', onAppStateChange);

    return () => subscription.remove();
  }, []);

  return null;
}
