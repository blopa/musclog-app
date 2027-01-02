import { getNutritionDayStatuses, type NutritionDayStatus } from '@/database/nutritionDayCoverage';
import { NutritionService } from '@/database/services/NutritionService';
import { utcDayKeyFromLocalDate } from '@/utils/calendarDate';
import { foodDayKeyRange } from '@/utils/foodDay';

export async function loadNutritionDayStatuses(
  startDate: Date,
  endDate: Date
): Promise<Map<number, NutritionDayStatus>> {
  const logs = await NutritionService.getNutritionLogsForDateRange(startDate, endDate);
  const range = foodDayKeyRange(utcDayKeyFromLocalDate(startDate), utcDayKeyFromLocalDate(endDate));

  return getNutritionDayStatuses(logs, range);
}
