import type { LiftingExperience } from '@/database/models/User';
import { MuscleLoadRepository } from '@/database/repositories/MuscleLoadRepository';
import { TrainingWeekRepository } from '@/database/repositories/TrainingWeekRepository';
import { WorkoutLogRepository } from '@/database/repositories/WorkoutLogRepository';
import { NutritionGoalService } from '@/database/services/NutritionGoalService';
import { UserService } from '@/database/services/UserService';
import { calculationProfile } from '@/utils/calculationProfile';
import { MS_PER_SOLAR_DAY } from '@/utils/calendarDate';
import { trainingRules } from '@/utils/rules/training';
import type { TimeWindow } from '@/utils/timeWindow';
import { resolveCutWindows } from '@/utils/trainingBalance/cutWindows';
import type { TrainingBalanceCardioEntry, TrainingBalanceSet } from '@/utils/trainingBalance/types';

export type TrainingBalanceData = {
  sets: TrainingBalanceSet[];
  cardio: TrainingBalanceCardioEntry[];
  lighterWindows: TimeWindow[];
  cutWindows: TimeWindow[];
  experience: LiftingExperience;
  now: number;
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
}
