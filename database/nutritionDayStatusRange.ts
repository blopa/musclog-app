import { getNutritionDayStatuses, type NutritionDayStatus } from '@/database/nutritionDayCoverage';
import { NutritionService } from '@/database/services/NutritionService';
import { dayKeyRange, utcDayKeyFromLocalDate } from '@/utils/calendarDate';

export async function loadNutritionDayStatuses(
  startDate: Date,
  endDate: Date
): Promise<Map<number, NutritionDayStatus>> {
  const logs = await NutritionService.getNutritionLogsForDateRange(startDate, endDate);
  const range = dayKeyRange(utcDayKeyFromLocalDate(startDate), utcDayKeyFromLocalDate(endDate));

  return getNutritionDayStatuses(logs, range);
}
