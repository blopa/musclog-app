import type { WeightGoal } from '@/database/models/User';
import { getNutritionDayCoverage } from '@/database/nutritionDayCoverage';
import { NutritionGoalService } from '@/database/services/NutritionGoalService';
import { NutritionService } from '@/database/services/NutritionService';
import { UserMetricService } from '@/database/services/UserMetricService';
import {
  calendarDateFromRecordDay,
  localDayClosedRangeMaxMs,
  localDayKeyPlusCalendarDays,
  localDayStartMs,
  utcDayKeyFromLocalDate,
  utcNormalizedDayKey,
} from '@/utils/calendarDate';
import { foodDayKeyRange } from '@/utils/foodDay';
import { nutritionRules } from '@/utils/rules/nutrition';
import { averagePointsByDay } from '@/utils/trendWeight';
import { storedWeightToKg } from '@/utils/unitConversion';
import {
  findSuddenWeightChange,
  foodLeavesChangeUnexplained,
  forecastGoalWeight,
  isCompleteIntakeDay,
  type SuddenWeightChange,
  type WeightForecast,
} from '@/utils/weightOutlook';

export type WeightOutlook = {
  jump: Pick<SuddenWeightChange, 'changeKg' | 'sinceDayKey'> | null;
  forecast: WeightForecast | null;
};

export const NO_WEIGHT_OUTLOOK: WeightOutlook = { jump: null, forecast: null };

export type WeightOutlookRequest = {
  maintenanceKcal: number | null;
  userGoal: WeightGoal;
  includeForecast: boolean;
  heightCm?: number | null;
};

const PHASE_GOAL = { cut: 'lose', maintain: 'maintain', bulk: 'gain' } as const;

async function readWeighIns(now: Date) {
  const lookbackDays = Math.max(
    nutritionRules.weightForecast.windowDays,
    nutritionRules.weightNote.maxGapDays
  );
  const metrics = await UserMetricService.getMetricsHistory('weight', {
    startDate: localDayKeyPlusCalendarDays(localDayStartMs(now), -lookbackDays),
    endDate: localDayClosedRangeMaxMs(now),
  });

  return Promise.all(
    metrics.map(async (metric) => {
      const { value, unit } = await metric.getDecrypted();

      return {
        date: utcNormalizedDayKey(metric.date, metric.timezone),
        value: storedWeightToKg(value, unit),
      };
    })
  );
}

async function readIntake(dayKeys: number[], maintenanceKcal: number): Promise<(number | null)[]> {
  if (dayKeys.length === 0) {
    return [];
  }

  const range = foodDayKeyRange(Math.min(...dayKeys), Math.max(...dayKeys));
  const [{ effectiveDayKeys: fastedDayKeys }, dailyNutrients] = await Promise.all([
    getNutritionDayCoverage([], { range }),
    Promise.all(
      dayKeys.map((dayKey) =>
        NutritionService.getDailyNutrients(calendarDateFromRecordDay(dayKey, '+00:00'))
      )
    ),
  ]);

  return dayKeys.map((dayKey, index) => {
    const { calories } = dailyNutrients[index];
    if (fastedDayKeys.has(dayKey) && calories === 0) {
      return 0;
    }

    return isCompleteIntakeDay(calories, maintenanceKcal) ? calories : null;
  });
}

export async function loadWeightOutlook({
  maintenanceKcal,
  userGoal,
  includeForecast,
  heightCm = null,
}: WeightOutlookRequest): Promise<WeightOutlook> {
  const now = new Date();
  const todayKey = utcDayKeyFromLocalDate(now);
  const [weighInsKg, goal] = await Promise.all([
    readWeighIns(now),
    NutritionGoalService.getCurrent(),
  ]);

  const dailyWeightsKg = averagePointsByDay(weighInsKg, { skipNonPositive: true });
  const change = findSuddenWeightChange(
    dailyWeightsKg,
    todayKey,
    goal?.eatingPhase ? PHASE_GOAL[goal.eatingPhase] : userGoal
  );
  const unexplained =
    change !== null &&
    maintenanceKcal !== null &&
    foodLeavesChangeUnexplained(
      change,
      await readIntake(change.dayKeys, maintenanceKcal),
      maintenanceKcal
    );

  return {
    jump: unexplained ? { changeKg: change.changeKg, sinceDayKey: change.sinceDayKey } : null,
    forecast:
      includeForecast && goal?.targetWeight
        ? forecastGoalWeight({
            dailyWeightsKg,
            todayKey,
            targetKg: goal.targetWeight,
            heightCm,
          })
        : null,
  };
}
