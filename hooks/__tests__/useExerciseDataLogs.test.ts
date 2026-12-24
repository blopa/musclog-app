import { renderHook, waitFor } from '@testing-library/react';

import { ExerciseService } from '@/database/services/ExerciseService';
import type { DataLogFilterState } from '@/utils/dataLogFilters';

import { useExerciseDataLogs } from '../useExerciseDataLogs';

jest.mock('@/database/services/ExerciseService', () => ({
  ExerciseService: { getExercisesPaginatedFiltered: jest.fn() },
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
  colors: {
    status: {
      error: name,
      info: `info-${name}`,
      purple: 'purple',
      pink: 'pink',
      warning: 'warning',
      amber: 'amber',
      indigo: 'indigo',
      neutralWash: 'wash',
    },
    accent: { primary: 'accent', tertiary: 'tertiary' },
    tint: {
      error10: `${name}-10`,
      info10: `info-${name}-10`,
      purple10: 'purple-10',
      warning10: 'warning-10',
      amber10: 'amber-10',
      indigo10: 'indigo-10',
      rose10: 'rose-10',
      primary10: 'accent-10',
    },
    text: { tertiary: 'text-tertiary' },
  },
});

const DAY_AT = new Date(2026, 5, 10).getTime();

const exercise = (id: string, name: string, muscleGroup: string | null) =>
  ({
    id,
    name,
    muscleGroup,
    equipmentType: 'cable',
    source: 'app',
    createdAt: DAY_AT,
  }) as never;

const service = ExerciseService.getExercisesPaginatedFiltered as jest.Mock;

beforeEach(() => {
  service.mockReset();
  mockTheme = makeTheme('red');
});

describe('useExerciseDataLogs', () => {
  it('shows each loaded exercise with its name and an unknown-name fallback', async () => {
    service.mockResolvedValue([exercise('e1', 'Cable Row', 'back'), exercise('e2', '', 'chest')]);

    const { result } = renderHook(() => useExerciseDataLogs());
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    const items = result.current.dayGroups.flatMap((group) => group.items);
    expect(items.map((item) => item.name)).toEqual([
      'Cable Row',
      'exercises.manageExerciseData.unknownExercise',
    ]);
    expect(items[0]).toMatchObject({
      id: 'e1',
      icon: 'fitness-center',
      iconColor: 'info-red',
      iconBgColor: 'info-red-10',
      source: 'app',
    });
  });

  it('passes the equipment selection and the search to the service', async () => {
    service.mockResolvedValue([]);
    const filters: DataLogFilterState = {
      variant: 'exercise',
      selected: { equipmentTypes: ['cable'] },
    };

    const { result } = renderHook(() => useExerciseDataLogs({ filters }));
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(service).toHaveBeenCalledWith(
      expect.any(Number),
      0,
      expect.objectContaining({
        equipmentTypes: ['cable'],
        searchTerm: '',
        order: 'newest',
      })
    );
  });

  it('recolours the loaded rows for a new theme without reading the service again', async () => {
    service.mockResolvedValue([exercise('e1', 'Cable Row', 'back')]);

    const { result, rerender } = renderHook(() => useExerciseDataLogs());
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    service.mockClear();

    mockTheme = makeTheme('blue');
    rerender();

    const [item] = result.current.dayGroups.flatMap((group) => group.items);
    expect(item.iconColor).toBe('info-blue');
    expect(service).not.toHaveBeenCalled();
  });
});
