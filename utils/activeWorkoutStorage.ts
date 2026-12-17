import AsyncStorage from '@react-native-async-storage/async-storage';

import { NotificationService } from '@/services/NotificationService';

const ACTIVE_WORKOUT_KEY = 'active_workout_log_id';
const WORKOUT_INSIGHTS_PREFIX = 'workout_insights_';
const REST_TIMER_END_AT_KEY = 'rest_timer_end_at';
const REST_TIMER_WORKOUT_KEY = 'rest_timer_workout_log_id';

export async function getActiveWorkoutLogId(): Promise<string | null> {
  try {
    return await AsyncStorage.getItem(ACTIVE_WORKOUT_KEY);
  } catch (error) {
    console.error('Error getting active workout from storage:', error);
    return null;
  }
}

export async function setActiveWorkoutLogId(workoutLogId: string): Promise<void> {
  try {
    await AsyncStorage.setItem(ACTIVE_WORKOUT_KEY, workoutLogId);
  } catch (error) {
    console.error('Error setting active workout in storage:', error);
    throw error;
  }
}

export async function clearActiveWorkoutLogId(): Promise<void> {
  try {
    const workoutLogId = await getActiveWorkoutLogId();
    const keysToRemove: string[] = [ACTIVE_WORKOUT_KEY];

    if (workoutLogId) {
      keysToRemove.push(`${WORKOUT_INSIGHTS_PREFIX}${workoutLogId}`);
    }

    await AsyncStorage.multiRemove(keysToRemove);

    await NotificationService.dismissActiveWorkoutNotification();
    await NotificationService.cancelUnfinishedWorkoutReminder();
    await NotificationService.cancelRestTimerNotification();
    await NotificationService.cancelWorkTimerNotification();
  } catch (error) {
    console.error('Error clearing active workout from storage:', error);
    throw error;
  }
}

export async function hasActiveWorkout(): Promise<boolean> {
  const workoutLogId = await getActiveWorkoutLogId();
  return workoutLogId !== null;
}

export async function getDismissedInsights(workoutLogId: string): Promise<{ fueling?: boolean }> {
  try {
    const data = await AsyncStorage.getItem(`${WORKOUT_INSIGHTS_PREFIX}${workoutLogId}`);
    return data ? JSON.parse(data) : {};
  } catch (error) {
    console.error('Error getting dismissed insights from storage:', error);
    return {};
  }
}

export async function setInsightDismissed(
  workoutLogId: string,
  insightType: 'fueling'
): Promise<void> {
  try {
    const current = await getDismissedInsights(workoutLogId);
    const updated = { ...current, [insightType]: true };
    await AsyncStorage.setItem(
      `${WORKOUT_INSIGHTS_PREFIX}${workoutLogId}`,
      JSON.stringify(updated)
    );
  } catch (error) {
    console.error('Error setting dismissed insight in storage:', error);
  }
}

export async function getRestTimerEndAt(workoutLogId: string): Promise<number | null> {
  try {
    const [endAt, ownerLogId] = await Promise.all([
      AsyncStorage.getItem(REST_TIMER_END_AT_KEY),
      AsyncStorage.getItem(REST_TIMER_WORKOUT_KEY),
    ]);

    if (!endAt || ownerLogId !== workoutLogId) {
      return null;
    }

    return parseInt(endAt, 10);
  } catch (error) {
    console.error('Error getting rest timer end timestamp from storage:', error);
    return null;
  }
}

export async function setRestTimerEndAt(workoutLogId: string, endAt: number): Promise<void> {
  try {
    await Promise.all([
      AsyncStorage.setItem(REST_TIMER_END_AT_KEY, String(endAt)),
      AsyncStorage.setItem(REST_TIMER_WORKOUT_KEY, workoutLogId),
    ]);
  } catch (error) {
    console.error('Error saving rest timer end timestamp to storage:', error);
  }
}

export async function clearRestTimerEndAt(): Promise<void> {
  try {
    await Promise.all([
      AsyncStorage.removeItem(REST_TIMER_END_AT_KEY),
      AsyncStorage.removeItem(REST_TIMER_WORKOUT_KEY),
    ]);
  } catch (error) {
    console.error('Error clearing rest timer end timestamp from storage:', error);
  }
}

export async function pruneWorkoutInsights(): Promise<void> {
  try {
    const activeWorkoutLogId = await getActiveWorkoutLogId();
    const allKeys = await AsyncStorage.getAllKeys();
    const insightKeys = allKeys.filter((key) => key.startsWith(WORKOUT_INSIGHTS_PREFIX));

    const activeInsightKey = activeWorkoutLogId
      ? `${WORKOUT_INSIGHTS_PREFIX}${activeWorkoutLogId}`
      : null;

    const keysToRemove = insightKeys.filter((key) => key !== activeInsightKey);

    if (keysToRemove.length > 0) {
      await AsyncStorage.multiRemove(keysToRemove);
    }
  } catch (error) {
    console.error('Error pruning workout insights from storage:', error);
  }
}
