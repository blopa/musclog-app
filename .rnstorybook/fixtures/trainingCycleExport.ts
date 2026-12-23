import { action } from 'storybook/actions';

import { contextsCsv, dayLogsCsv, periodsCsv } from '@/utils/cycle/cycleCsv';
import type {
  CycleContextDto,
  CycleDayLogDto,
  CycleHistoryEntry,
  CyclePeriodDto,
} from '@/utils/cycle/types';

export type SummaryRangeMonths = 3 | 6 | 12;

// Exercise the real CSV data generation but do not invoke OS sharing or print.
const report = action('Export synthetic cycle data');
export async function exportPeriodsCsv(periods: CyclePeriodDto[], history: CycleHistoryEntry[]) {
  report('Period CSV', periodsCsv(periods, history));
}

export async function exportDayLogsCsv(
  logs: CycleDayLogDto[],
  moods: { date: number; value: number }[] = []
) {
  report('Day log CSV', dayLogsCsv(logs, moods));
}

export async function exportContextsCsv(contexts: CycleContextDto[]) {
  report('Context CSV', contextsCsv(contexts));
}

export async function shareAppointmentSummary(data: unknown) {
  report('Appointment summary', data);
}
