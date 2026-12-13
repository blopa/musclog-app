import { render, screen } from '@testing-library/react';

import { FoodSearchModal } from '@/components/modals/FoodSearchModal';

jest.mock('@/components/FilterTabs', () => ({ FilterTabs: () => null }));
jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key, i18n: { resolvedLanguage: 'en-US' } }),
}));
jest.mock('@/lang/lang', () => ({ __esModule: true, default: { t: (key: string) => key } }));
jest.mock('@/utils/feedbackHaptics', () => ({ confirmHaptic: jest.fn() }));
const mockSnackbar = { showSnackbar: jest.fn() };
jest.mock('@/context/SnackbarContext', () => ({ useSnackbar: () => mockSnackbar }));
jest.mock('@/hooks/useTheme', () => {
  const anyValue: unknown = new Proxy(function () {}, {
    get: (_target, key) => (key === Symbol.toPrimitive ? () => 0 : anyValue),
  });
  return { useTheme: () => anyValue };
});
jest.mock('@/hooks/useSettings', () => ({
  useSettings: () => ({ foodSearchSource: 'local', intuitiveEatingMode: false, units: 'metric' }),
}));
jest.mock('@/hooks/useEnergyUnit', () => ({
  useEnergyUnit: () => ({ formatEnergyWithUnit: (v: number) => `${v}` }),
}));
jest.mock('@/hooks/useFormatAppNumber', () => ({
  useFormatAppNumber: () => ({ formatNumber: (v: number) => `${v}` }),
}));
jest.mock('@/hooks/useKeepScreenAwake', () => ({ useKeepScreenAwake: jest.fn() }));
const mockYesterday = {
  yesterdayMealData: { logs: [{ id: 'y1' }], totalCalories: 100 },
  isLoadingYesterday: false,
  hasItemsTrackedForSelectedDate: false,
};
jest.mock('@/hooks/useYesterdayMealData', () => ({
  useYesterdayMealData: () => mockYesterday,
}));
const mockRecent = { recentFoods: [] };
jest.mock('@/hooks/useNutritionLogs', () => ({
  __esModule: true,
  default: () => mockRecent,
}));
const mockSearch = {
  results: [],
  isLoadingLocal: false,
  isLoadingAPI: false,
  isLoadingUSDA: false,
  hasMoreLocal: false,
  hasMoreAPI: false,
  hasMoreUSDA: false,
  isLoadingMoreLocal: false,
  isLoadingMoreAPI: false,
  isLoadingMoreUSDA: false,
  loadMoreLocal: jest.fn(),
  loadMoreAPI: jest.fn(),
  loadMoreUSDA: jest.fn(),
  error: null,
  apiError: null,
  usdaError: null,
  cancelSearch: jest.fn(),
  triggerNow: jest.fn(),
  resultsBySource: { all: [], local: [], api: [], usda: [], cnf: [] },
  hasMoreCnf: false,
  loadMoreCnf: jest.fn(),
  cnfStatus: 'ready',
  localCount: 0,
  apiCount: 0,
  hasLocalResults: false,
  hasApiResults: false,
  firstResolvedApi: false,
  hasApiResultsOrPending: false,
};
jest.mock('@/hooks/useUnifiedFoodSearch', () => ({
  useUnifiedFoodSearch: () => mockSearch,
}));
const mockFavorites = {
  foods: [],
  isLoading: false,
  isLoadingMore: false,
  hasMore: false,
  loadMore: jest.fn(),
  totalCount: 0,
  error: null,
};
jest.mock('@/hooks/useFavoriteFoods', () => ({
  useFavoriteFoods: () => mockFavorites,
}));
const mockMeals = {
  meals: [],
  isLoading: false,
  isLoadingMore: false,
  hasMore: false,
  loadMore: jest.fn(),
  totalCount: 0,
};
jest.mock('@/hooks/useMeals', () => ({
  useMeals: () => mockMeals,
}));
jest.mock('@/database/services/FoodPortionService', () => ({
  FoodPortionService: { get100gPortion: jest.fn(async () => null) },
}));
jest.mock('@/database/services/NutritionService', () => ({
  NutritionService: {
    getMostEatenFoodsByMealType: jest.fn(async () => []),
    getMostEatenFoods: jest.fn(async () => []),
  },
}));
jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));
jest.mock('@/components/cards/FoodSearchItemCard', () => ({ FoodSearchItemCard: () => null }));
jest.mock('@/components/cards/SameAsYesterdayCard', () => ({
  SameAsYesterdayCard: ({ title }: { title?: string }) => <div>{title ?? 'SAME_AS_YESTERDAY'}</div>,
}));
jest.mock('@/components/theme/Button', () => ({ Button: () => null }));
jest.mock('@/components/modals/FoodMealTrackingDetailsModal', () => ({
  FoodMealTrackingDetailsModal: () => null,
}));
jest.mock('@/components/modals/RecentNutritionHistoryModal', () => ({
  RecentNutritionHistoryModal: () => null,
}));
jest.mock('@/components/modals/ConfirmationModal', () => ({ ConfirmationModal: () => null }));
jest.mock('@/components/modals/FullScreenModal', () => ({
  FullScreenModal: ({
    title,
    headerRight,
    children,
  }: {
    title: string;
    headerRight?: React.ReactNode;
    children: React.ReactNode;
  }) => (
    <div>
      <h1>{title}</h1>
      {headerRight}
      {children}
    </div>
  ),
}));

const baseProps = { visible: true, onClose: jest.fn(), mealType: 'breakfast' as const };

describe('FoodSearchModal pick mode', () => {
  it('hides the meals tab, the create-food button and the yesterday card and retitles the modal', () => {
    render(<FoodSearchModal {...baseProps} onFoodPicked={jest.fn()} onCreatePress={undefined} />);

    expect(screen.queryByText('foodSearch.createFood')).toBeNull();
    expect(screen.queryByText('SAME_AS_YESTERDAY')).toBeNull();
    expect(screen.getByRole('heading', { name: 'food.estimateReview.chooseFood' })).toBeTruthy();
    expect(screen.queryByText(/foodSearch\.filters\.meals/)).toBeNull();
  });

  it('keeps the meals tab, the create-food button and the title without onFoodPicked', () => {
    render(<FoodSearchModal {...baseProps} onCreatePress={jest.fn()} />);

    expect(screen.getByText('foodSearch.createFood')).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'food.meals.addFoodTo' })).toBeTruthy();
    expect(screen.getByText(/foodSearch\.filters\.meals/)).toBeTruthy();
  });
});
