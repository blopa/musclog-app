import { SETTINGS } from '@/constants/settingDefinitions';
import { MuscleLoadRepository } from '@/database/repositories/MuscleLoadRepository';
import { TrainingWeekRepository } from '@/database/repositories/TrainingWeekRepository';
import { WorkoutLogRepository } from '@/database/repositories/WorkoutLogRepository';
import { NutritionGoalService } from '@/database/services/NutritionGoalService';
import { SettingsService } from '@/database/services/SettingsService';
import { UserService } from '@/database/services/UserService';
import { calculationProfile } from '@/utils/calculationProfile';
import { MS_PER_SOLAR_DAY } from '@/utils/calendarDate';
import { trainingRules } from '@/utils/rules/training';
import { resolveCutWindows } from '@/utils/trainingBalance/cutWindows';
import { summarizeTrainingBalance } from '@/utils/trainingBalance/summarizeTrainingBalance';
import type {
  TrainingBalanceData,
  TrainingBalanceGroup,
  TrainingBalanceSummary,
} from '@/utils/trainingBalance/types';

export type TrainingBalanceReading = {
  summary: TrainingBalanceSummary;
  excludedGroups: readonly TrainingBalanceGroup[];
  lastSessionAt: number | null;
};

export class TrainingBalanceService {
  static async fetchData(now: number = Date.now()): Promise<TrainingBalanceData> {
    const { maxLookbackWeeks, recentDays } = trainingRules.trainingBalance;
    const lastSessionAgeWeeks = maxLookbackWeeks;
    const setsSince = now - (lastSessionAgeWeeks + maxLookbackWeeks) * 7 * MS_PER_SOLAR_DAY;

    const [sets, cardio, lighterWindows, goals, user] = await Promise.all([
      MuscleLoadRepository.fetchSetsSince(setsSince),
      WorkoutLogRepository.fetchCardioSince(now - (recentDays + 1) * MS_PER_SOLAR_DAY),
      TrainingWeekRepository.lighterWeekWindows(),
      NutritionGoalService.getHistory(),
      UserService.getCurrentUser(),
    ]);

    return {
      sets,
      cardio,
      lighterWindows,
      cutWindows: resolveCutWindows(goals, user, now),
      experience: calculationProfile(user).liftingExperience,
      now,
    };
  }

  static async load(now: number = Date.now()): Promise<TrainingBalanceReading> {
    const [data, comeback, excludedGroups] = await Promise.all([
      TrainingBalanceService.fetchData(now),
      SettingsService.get(SETTINGS.comebackState),
      SettingsService.get(SETTINGS.trainingBalanceExcludedGroups),
    ]);
    const startedAt = [...data.sets, ...data.cardio].map((entry) => entry.startedAt);

    return {
      summary: summarizeTrainingBalance(data, { comeback, excludedGroups }),
      excludedGroups,
      lastSessionAt: startedAt.length > 0 ? Math.max(...startedAt) : null,
    };
  }
}
