import { SettingsService } from '@/database/services/SettingsService';
import { attempt } from '@/services/coachSnapshot';
import { localCalendarDayPlusDays } from '@/utils/calendarDate';
import type { RetrieveRequest } from '@/utils/coachContext/types';

export type HistoryReach = { kind: 'all' } | { kind: 'none' } | { kind: 'since'; earliest: Date };

const READERS = {
  nutrition: () => SettingsService.getNutritionLogHistoryDays(),
  workout: () => SettingsService.getWorkoutHistoryDays(),
} as const;

export async function historyReach(
  request: Pick<RetrieveRequest, 'leavesDevice' | 'now'>,
  kind: keyof typeof READERS
): Promise<HistoryReach> {
  if (!request.leavesDevice) {
    return { kind: 'all' };
  }

  const setting = await attempt(`${kind}.historyDays`, READERS[kind], 'none');
  const days = setting === 'none' ? 0 : Number(setting);
  if (!(days > 0)) {
    return { kind: 'none' };
  }

  return { kind: 'since', earliest: localCalendarDayPlusDays(request.now, -(days - 1)) };
}
