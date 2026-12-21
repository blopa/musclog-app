import { renderHook, waitFor } from '@testing-library/react';

import { WorkoutService } from '@/database/services/WorkoutService';
import { useCycleInsights } from '@/hooks/useCycleInsights';
import { useMenstrualCycle } from '@/hooks/useMenstrualCycle';
import { localDayClosedRangeForLastCalendarDays } from '@/utils/calendarDate';

jest.mock('@/database/services/WorkoutService', () => ({
  WorkoutService: { getWorkoutHistory: jest.fn(async () => []) },
}));
jest.mock('@/database/repositories/TrainingWeekRepository', () => ({
  TrainingWeekRepository: { lighterWeekWindows: jest.fn(async () => []) },
}));
jest.mock('@/hooks/useMenstrualCycle', () => ({ useMenstrualCycle: jest.fn() }));
jest.mock('@/utils/cycle/cycleInsights', () => ({ computeInsights: jest.fn(() => []) }));
jest.mock('@/utils/calendarDate', () => ({
  ...jest.requireActual('@/utils/calendarDate'),
  localDayClosedRangeForLastCalendarDays: jest.fn(),
}));

beforeEach(() => jest.clearAllMocks());

it.each([
  ['spring', 2, 29, 23],
  ['fall', 9, 25, 25],
] as const)('queries all of the %s-transition date', async (_season, month, day, hours) => {
  const today = new Date(2026, month, day).getTime();
  const range = {
    startDate: today - (400 * 24 - 1) * 3_600_000,
    endDate: today + hours * 3_600_000 - 1,
  };
  jest.mocked(useMenstrualCycle).mockReturnValue({
    periods: [{}, {}, {}],
    history: [],
    dayLogs: [],
    moods: [],
    today,
    isActive: true,
  } as unknown as ReturnType<typeof useMenstrualCycle>);
  jest.mocked(localDayClosedRangeForLastCalendarDays).mockReturnValue(range);
  renderHook(() => useCycleInsights());
  await waitFor(() => expect(WorkoutService.getWorkoutHistory).toHaveBeenLastCalledWith(range));
  expect(localDayClosedRangeForLastCalendarDays).toHaveBeenLastCalledWith(new Date(today), 401);
});
