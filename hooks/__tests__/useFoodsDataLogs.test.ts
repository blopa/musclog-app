/** @jest-environment jsdom */
import { renderHook, waitFor } from '@testing-library/react';

import { FoodService } from '@/database/services/FoodService';
import { useFoodsDataLogs } from '@/hooks/useFoodsDataLogs';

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
jest.mock('@/database/services/FoodService', () => ({
  FoodService: { getFoodsPaginated: jest.fn() },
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

const makeFood = (overrides: Record<string, unknown>) => ({
  id: 'food-1',
  name: 'Rice',
  calories: 130.4,
  protein: 2.6,
  carbs: 28.2,
  fat: 0.3,
  isFavorite: false,
  createdAt: new Date(2026, 5, 10).getTime(),
  ...overrides,
});

const USDA_FILTERS = { variant: 'food' as const, selected: { sources: ['usda'] } };

const getFoodsPaginated = FoodService.getFoodsPaginated as jest.Mock;

describe('useFoodsDataLogs', () => {
  beforeEach(() => {
    mockCurrentTheme = mockTheme('brand-a');
    getFoodsPaginated.mockReset();
  });

  it('loads foods as items with rounded macros and the icon for their name', async () => {
    getFoodsPaginated.mockResolvedValue([
      makeFood({ id: 'a', name: 'Boiled Egg' }),
      makeFood({ id: 'b', name: 'Rice' }),
    ]);

    const { result } = renderHook(() => useFoodsDataLogs());
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    const items = result.current.dayGroups.flatMap((group) => group.items);
    expect(items).toEqual([
      expect.objectContaining({
        id: 'a',
        name: 'Boiled Egg',
        calories: 130,
        protein: 3,
        carbs: 28,
        fat: 0,
        icon: 'egg',
        iconColor: 'indigo',
        iconBgColor: 'indigo10',
      }),
      expect.objectContaining({ id: 'b', icon: 'restaurant', iconColor: 'brand-a' }),
    ]);
  });

  it('derives the service filters from the query and the search text', async () => {
    getFoodsPaginated.mockResolvedValue([]);

    const { result } = renderHook(() =>
      useFoodsDataLogs({ filters: USDA_FILTERS, searchQuery: '' })
    );
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(getFoodsPaginated).toHaveBeenCalledWith(expect.any(Number), 0, {
      sources: ['usda'],
      favoritesOnly: false,
      searchTerm: '',
    });
  });

  it('relabels icon colors on a theme change without loading again', async () => {
    getFoodsPaginated.mockResolvedValue([makeFood({ id: 'a', name: 'Rice' })]);

    const { result, rerender } = renderHook(() => useFoodsDataLogs());
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(getFoodsPaginated).toHaveBeenCalledTimes(1);

    mockCurrentTheme = mockTheme('brand-b');
    rerender();

    expect(result.current.dayGroups.flatMap((group) => group.items)[0].iconColor).toBe('brand-b');
    expect(getFoodsPaginated).toHaveBeenCalledTimes(1);
  });
});
