/** @jest-environment jsdom */
import { renderHook, waitFor } from '@testing-library/react';

import { NutritionService } from '@/database/services/NutritionService';
import { useFoodDataLogs } from '@/hooks/useFoodDataLogs';

const mockTheme = (brand: string) => ({
  colors: {
    status: {
      brandBright: brand,
      indigo: 'indigo',
      warning: 'warning',
      info: 'info',
    },
    tint: {
      brandBright10: `${brand}10`,
      indigo10: 'indigo10',
      warning10: 'warning10',
      info10: 'info10',
    },
  },
});

let mockCurrentTheme = mockTheme('brand-a');

jest.mock('@/hooks/useTheme', () => ({
  useTheme: () => mockCurrentTheme,
}));
jest.mock('@/database/services/NutritionService', () => ({
  NutritionService: { getNutritionLogsPaginated: jest.fn() },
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

const makeLog = (id: string, name: string) => ({
  id,
  date: new Date(2026, 5, 10, 12).getTime(),
  getNutrients: async () => ({ calories: 250.6, protein: 20.2, carbs: 10, fat: 5.4 }),
  getDisplayName: async () => name,
  food: Promise.resolve({ name }),
});

const BREAKFAST_FILTERS = {
  variant: 'nutrition_log' as const,
  selected: { mealTypes: ['breakfast'] },
};

const getLogs = NutritionService.getNutritionLogsPaginated as jest.Mock;

describe('useFoodDataLogs', () => {
  beforeEach(() => {
    mockCurrentTheme = mockTheme('brand-a');
    getLogs.mockReset();
  });

  it('shows each log with rounded macros, its name and the icon for it', async () => {
    getLogs.mockResolvedValue([makeLog('log-1', 'Scrambled Eggs')]);

    const { result } = renderHook(() => useFoodDataLogs());
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    const items = result.current.dayGroups.flatMap((group) => group.items);
    expect(items).toEqual([
      {
        id: 'log-1',
        logId: 'log-1',
        name: 'Scrambled Eggs',
        calories: 251,
        protein: 20,
        carbs: 10,
        fat: 5,
        icon: 'egg',
        iconColor: 'indigo',
        iconBgColor: 'indigo10',
      },
    ]);
  });

  it.each([
    ['-05:00', 9],
    ['+09:00', 10],
  ] as const)(
    'groups a log by its stored %s timezone calendar day',
    async (timezone, expectedDay) => {
      const date = Date.UTC(2026, 5, 10, 1);
      getLogs.mockResolvedValue([{ ...makeLog('log-tz', 'Egg'), date, timezone }]);

      const { result } = renderHook(() => useFoodDataLogs());
      await waitFor(() => expect(result.current.isLoading).toBe(false));

      expect(result.current.dayGroups[0].dateTimestamp).toBe(
        new Date(2026, 5, expectedDay).getTime()
      );
    }
  );

  it('passes the meal type and day range of the filters to the service', async () => {
    getLogs.mockResolvedValue([]);

    const { result } = renderHook(() => useFoodDataLogs({ filters: BREAKFAST_FILTERS }));
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(getLogs).toHaveBeenCalledWith(expect.any(Number), 0, {
      mealTypes: ['breakfast'],
      dayRange: undefined,
    });
  });

  it('relabels icon colors on a theme change without loading again', async () => {
    getLogs.mockResolvedValue([makeLog('log-1', 'Scrambled Eggs')]);

    const { result, rerender } = renderHook(() => useFoodDataLogs());
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(getLogs).toHaveBeenCalledTimes(1);

    mockCurrentTheme = mockTheme('brand-b');
    rerender();

    expect(result.current.dayGroups.flatMap((group) => group.items)[0].iconColor).toBe('indigo');
    expect(getLogs).toHaveBeenCalledTimes(1);
  });
});
