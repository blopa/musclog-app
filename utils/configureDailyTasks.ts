import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

import { SETTINGS } from '@/constants/settingDefinitions';
import { waitForDbReady } from '@/database/dbReady';
import { ChatService } from '@/database/services/ChatService';
import { NutritionService } from '@/database/services/NutritionService';
import { SettingsService } from '@/database/services/SettingsService';
import { WorkoutService } from '@/database/services/WorkoutService';
import i18n from '@/lang/lang';
import AiService from '@/services/AiService';

import {
  formatLocalCalendarDayIso,
  isSameLocalCalendarDay,
  localCalendarDayDateFromDayKeyMs,
  localDayClosedRangeMaxMs,
  localDayKeyPlusCalendarDaysFromNow,
  localDayStartMs,
} from './calendarDate';
import { getNutritionInsights, getRecentWorkoutsInsights } from './coachFeatures';

const DAILY_TASKS_TIMESTAMP_KEY = 'daily_tasks_last_run';

async function shouldRunToday(): Promise<boolean> {
  try {
    const lastRunTimestamp = await AsyncStorage.getItem(DAILY_TASKS_TIMESTAMP_KEY);
    if (!lastRunTimestamp) {
      return true;
    }

    const lastRunDate = new Date(parseInt(lastRunTimestamp, 10));
    const today = new Date();

    return !isSameLocalCalendarDay(lastRunDate, today);
  } catch (error) {
    console.error('[shouldRunToday] Error:', error);
    return false;
  }
}

async function markTodayAsRun(): Promise<void> {
  try {
    await AsyncStorage.setItem(DAILY_TASKS_TIMESTAMP_KEY, Date.now().toString());
  } catch (error) {
    console.error('[markTodayAsRun] Error:', error);
  }
}

export async function configureDailyTasks(onInsightsGenerated?: () => void): Promise<void> {
  try {
    if (Platform.OS === 'web') {
      console.log('[configureDailyTasks] Skipping on web platform');
      return;
    }

    await waitForDbReady();

    const runToday = await shouldRunToday();
    if (!runToday) {
      console.log('[configureDailyTasks] Already ran today, skipping');
      return;
    }

    console.log('[configureDailyTasks] Starting daily tasks');

    const aiConfig = await AiService.getAiConfig();
    if (!aiConfig) {
      console.log('[configureDailyTasks] AI not configured, skipping insights');
      return;
    }

    const today = new Date();
    const startCal = localCalendarDayDateFromDayKeyMs(localDayKeyPlusCalendarDaysFromNow(-7));
    const startDateStr = formatLocalCalendarDayIso(startCal);
    const endDateStr = formatLocalCalendarDayIso(today);

    const [workoutInsightsEnabled, nutritionInsightsEnabled] = await Promise.all([
      SettingsService.get(SETTINGS.workoutInsights),
      SettingsService.get(SETTINGS.dailyNutritionInsights),
    ]);

    if (!workoutInsightsEnabled) {
      console.log('[configureDailyTasks] Workout insights disabled, skipping');
    } else {
      try {
        const startTs = localDayStartMs(startCal);
        const endTs = localDayClosedRangeMaxMs(today);
        const workoutLogs = await WorkoutService.getWorkoutHistory({
          startDate: startTs,
          endDate: endTs,
        });

        let workoutMessage: string;
        if (workoutLogs.length === 0) {
          workoutMessage = i18n.t('coach.insights.noWorkoutLogs');
        } else {
          console.log('[configureDailyTasks] Generating workout insights...');
          workoutMessage =
            (await getRecentWorkoutsInsights(
              { ...aiConfig, background: true },
              startDateStr,
              endDateStr
            )) ?? '';
        }

        if (workoutMessage) {
          await ChatService.saveMessage({
            sender: 'coach',
            message: workoutMessage,
            context: 'exercise',
            messageType: 'text',
            summarizedMessage: workoutMessage.substring(0, 200),
          });
          console.log('[configureDailyTasks] Workout insights saved');
        }
      } catch (error) {
        console.error('[configureDailyTasks] Error generating workout insights:', error);
      }
    }

    if (!nutritionInsightsEnabled) {
      console.log('[configureDailyTasks] Nutrition insights disabled, skipping');
    } else {
      try {
        const nutritionLogs = await NutritionService.getNutritionLogsForDateRange(startCal, today);

        let nutritionMessage: string;
        if (nutritionLogs.length === 0) {
          nutritionMessage = i18n.t('coach.insights.noNutritionLogs');
        } else {
          console.log('[configureDailyTasks] Generating nutrition insights...');
          nutritionMessage =
            (await getNutritionInsights(
              { ...aiConfig, background: true },
              startDateStr,
              endDateStr
            )) ?? '';
        }

        if (nutritionMessage) {
          await ChatService.saveMessage({
            sender: 'coach',
            message: nutritionMessage,
            context: 'nutrition',
            messageType: 'text',
            summarizedMessage: nutritionMessage.substring(0, 200),
          });
          console.log('[configureDailyTasks] Nutrition insights saved');
        }
      } catch (error) {
        console.error('[configureDailyTasks] Error generating nutrition insights:', error);
      }
    }

    await markTodayAsRun();
    onInsightsGenerated?.();

    console.log('[configureDailyTasks] Daily tasks completed');
  } catch (error) {
    console.error('[configureDailyTasks] Unexpected error:', error);
  }
}
