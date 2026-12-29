import { fireEvent, render, screen, waitFor } from '@testing-library/react';

import { FoodSearchModal } from '@/components/modals/FoodSearchModal';

jest.mock('platework/src/components/ScrollableChipRow', () => ({ ScrollableChipRow: () => null }));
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
  return { useTheme: () => anyValue, useThemeIdOrNull: () => null };
});
jest.mock('@/hooks/useSettings', () => ({
  useSettings: () => ({ foodSearchSource: 'local', intuitiveEatingMode: false, units: 'metric' }),
}));
jest.mock('@/hooks/useEnergyUnit', () => ({
  useEnergyUnit: () => ({
    formatEnergyWithUnit: (v: number) => `${v}`,
    toDisplay: (v: number) => v,
    unitLabel: 'kcal',
  }),
}));
jest.mock('@/hooks/useFormatAppNumber', () => ({
  useFormatAppNumber: () => ({
    formatNumber: (v: number) => `${v}`,
    formatRoundedDecimal: (v: number) => `${v}`,
  }),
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
const mockRecent = { recentFoods: [], isLoading: false };
jest.mock('@/hooks/useNutritionLogs', () => ({
  useNutritionLogs: () => mockRecent,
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
  meals: [] as { id: string; name: string }[],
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
jest.mock('@/components/cards/FoodSearchItemCard', () => ({
  FoodSearchItemCard: () => null,
  FoodSearchItemCardSkeleton: () => <div>CARD_SKELETON</div>,
}));
jest.mock('@/components/cards/SameAsYesterdayCard', () => ({
  SameAsYesterdayCard: ({ title }: { title?: string }) => <div>{title ?? 'SAME_AS_YESTERDAY'}</div>,
}));
jest.mock('platework/src/components/Button', () => ({ Button: () => null }));
jest.mock('@/components/modals/FoodMealTrackingDetailsModal', () => ({
  FoodMealTrackingDetailsModal: ({ visible }: { visible: boolean }) =>
    visible ? <div>MEAL_OR_FOOD_DETAILS</div> : null,
}));
jest.mock('@/database/services/mealResolution', () => ({
  withMealTotals: jest.fn(async (meals: { id: string }[]) =>
    meals.map((meal) => ({
      meal,
      totals: { calories: 550, protein: 20, carbs: 60, fat: 22, fiber: 3, grams: 250 },
    }))
  ),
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

const browseToLoad = () => waitFor(() => expect(screen.queryByText('CARD_SKELETON')).toBeNull());

describe('FoodSearchModal pick mode', () => {
  it('hides the meals tab, the create-food button and the yesterday card and retitles the modal', async () => {
    render(<FoodSearchModal {...baseProps} onFoodPicked={jest.fn()} onCreatePress={undefined} />);
    await browseToLoad();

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

  it('shows the saved meals with onMealPicked and hands a picked meal to it, opening no details', async () => {
    const meal = { id: 'meal-1', name: 'Pizza night' };
    mockMeals.meals = [meal] as typeof mockMeals.meals;
    const onMealPicked = jest.fn();

    render(
      <FoodSearchModal
        {...baseProps}
        initialTab="meals"
        onFoodPicked={jest.fn()}
        onMealPicked={onMealPicked}
      />
    );

    expect(await screen.findByText('Pizza night')).toBeTruthy();
    fireEvent.click(screen.getByLabelText('common.a11y.add'));

    expect(onMealPicked).toHaveBeenCalledWith(meal);
    expect(screen.queryByText('MEAL_OR_FOOD_DETAILS')).toBeNull();
    mockMeals.meals = [];
  });
});

describe('FoodSearchModal first load', () => {
  afterEach(() => {
    mockRecent.isLoading = false;
  });

  it('covers the list until it has loaded and never again for a background reload', async () => {
    mockRecent.isLoading = true;
    const { rerender } = render(<FoodSearchModal {...baseProps} />);
    expect(screen.getAllByText('CARD_SKELETON')).toHaveLength(5);
    expect(screen.queryByText('foodSearch.noRecentFoods')).toBeNull();

    mockRecent.isLoading = false;
    rerender(<FoodSearchModal {...baseProps} />);
    await browseToLoad();
    expect(screen.getByText('foodSearch.noRecentFoods')).toBeTruthy();

    mockRecent.isLoading = true;
    rerender(<FoodSearchModal {...baseProps} />);
    expect(screen.queryByText('CARD_SKELETON')).toBeNull();
    expect(screen.getByText('foodSearch.noRecentFoods')).toBeTruthy();
  });
});
