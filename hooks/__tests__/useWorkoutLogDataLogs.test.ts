import { renderHook, waitFor } from '@testing-library/react';

import { WorkoutService } from '@/database/services/WorkoutService';
import type { DataLogFilterState } from '@/utils/dataLogFilters';

import { useWorkoutLogDataLogs } from '../useWorkoutLogDataLogs';

jest.mock('@/database/services/WorkoutService', () => ({
  WorkoutService: { getWorkoutHistory: jest.fn() },
}));
jest.mock('@/hooks/useDateFnsLocale', () => ({
  useDateFnsLocale: () => require('date-fns/locale').enUS,
}));
jest.mock('react-i18next', () => ({
  initReactI18next: { type: '3rdParty', init: () => undefined },
  useTranslation: () => ({ t: (key: string) => key }),
}));
jest.mock('@/utils/handleError', () => ({
  handleError: jest.fn(),
}));
jest.mock('@/utils/formatDateLabels', () => ({
  formatRelativeDay: () => 'today',
}));

let mockTheme: unknown;
jest.mock('@/hooks/useTheme', () => ({
  useTheme: () => mockTheme,
}));

const makeTheme = (name: string) => ({
  colors: { accent: { primary: `accent-${name}` }, tint: { primary10: `accent-${name}-10` } },
});

const DAY_AT = new Date(2026, 5, 10).getTime();

const log = (id: string, workoutName: string | null) =>
  ({
    id,
    workoutName,
    startedAt: DAY_AT,
    completedAt: DAY_AT + 3_600_000,
    totalVolume: 1200,
  }) as never;

const service = WorkoutService.getWorkoutHistory as jest.Mock;

beforeEach(() => {
  service.mockReset();
  mockTheme = makeTheme('red');
});

describe('useWorkoutLogDataLogs', () => {
  it('shows each loaded workout with its name and an unknown-name fallback', async () => {
    service.mockResolvedValue([log('w1', 'Push Day'), log('w2', null)]);

    const { result } = renderHook(() => useWorkoutLogDataLogs());
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    const items = result.current.dayGroups.flatMap((group) => group.items);
    expect(items.map((item) => item.name)).toEqual([
      'Push Day',
      'workoutLog.manageWorkoutLogData.unknownWorkout',
    ]);
    expect(items[0]).toMatchObject({
      id: 'w1',
      isCompleted: true,
      totalVolume: 1200,
      iconColor: 'accent-red',
      iconBgColor: 'accent-red-10',
    });
  });

  it('passes the type selection and a date range to the service', async () => {
    service.mockResolvedValue([]);
    const filters: DataLogFilterState = {
      variant: 'workoutLog',
      selected: { types: ['cardio'], range: ['7d'] },
    };

    const { result } = renderHook(() => useWorkoutLogDataLogs({ filters }));
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(service).toHaveBeenCalledWith(
      expect.objectContaining({ startDate: expect.any(Number), endDate: expect.any(Number) }),
      expect.any(Number),
      0,
      { types: ['cardio'], searchTerm: '' }
    );
  });

  it('recolours the loaded rows for a new theme without reading the service again', async () => {
    service.mockResolvedValue([log('w1', 'Push Day')]);

    const { result, rerender } = renderHook(() => useWorkoutLogDataLogs());
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    service.mockClear();

    mockTheme = makeTheme('blue');
    rerender();

    const [item] = result.current.dayGroups.flatMap((group) => group.items);
    expect(item.iconColor).toBe('accent-blue');
    expect(service).not.toHaveBeenCalled();
  });
});
