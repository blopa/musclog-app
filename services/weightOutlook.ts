import type { WeightGoal } from '@/database/models/User';
import { loggedOrFastedDayKeys } from '@/database/nutritionDayCoverage';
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
import { nutritionRules } from '@/utils/rules/nutrition';
import { storedHeightToCm, storedWeightToKg } from '@/utils/unitConversion';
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

async function readHeightCm(): Promise<number | null> {
  const height = await UserMetricService.getLatest('height');
  if (!height) {
    return null;
  }

  const { value, unit } = await height.getDecrypted();

  return storedHeightToCm(value, unit);
}

async function readIntake(dayKeys: number[], maintenanceKcal: number): Promise<(number | null)[]> {
  const fastedDayKeys = await loggedOrFastedDayKeys([]);

  return Promise.all(
    dayKeys.map(async (dayKey) => {
      const { calories } = await NutritionService.getDailyNutrients(
        calendarDateFromRecordDay(dayKey, '+00:00')
      );
      if (fastedDayKeys.has(dayKey) && calories === 0) {
        return 0;
      }

      return isCompleteIntakeDay(calories, maintenanceKcal) ? calories : null;
    })
  );
}

export async function loadWeightOutlook({
  maintenanceKcal,
  userGoal,
  includeForecast,
}: WeightOutlookRequest): Promise<WeightOutlook> {
  const now = new Date();
  const todayKey = utcDayKeyFromLocalDate(now);
  const [weighInsKg, goal] = await Promise.all([
    readWeighIns(now),
    NutritionGoalService.getCurrent(),
  ]);

  const change = findSuddenWeightChange(
    weighInsKg,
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
            weighInsKg,
            todayKey,
            targetKg: goal.targetWeight,
            heightCm: await readHeightCm(),
          })
        : null,
  };
}
