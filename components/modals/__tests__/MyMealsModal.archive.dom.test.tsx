import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';

import MyMealsModal from '@/components/modals/MyMealsModal';
import { withMealTotals } from '@/database/services/mealResolution';

const mockToggleFavorite = jest.fn();
const mockUseMeals = jest.fn();
const mockRefresh = jest.fn(() => Promise.resolve());
const mockArchiveMeal = jest.fn((_id: string) => Promise.resolve());
const mockUnarchiveMeal = jest.fn((_id: string) => Promise.resolve());
const mockShowSnackbar = jest.fn();

jest.mock('lucide-react-native', () => {
  const icon = () => null;
  return new Proxy(
    { __esModule: true },
    {
      get: (_target, prop) => (prop === '__esModule' ? true : icon),
    }
  );
});

const mockT = (key: string) => key;
const mockFormatRoundedDecimal = (v: number) => String(v);

jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: mockT }),
}));

jest.mock('@/lang/lang', () => ({
  __esModule: true,
  default: { t: (key: string) => key },
}));

jest.mock('@/hooks/useTheme', () => ({
  useTheme: () => require('@/theme').darkTheme,
}));

jest.mock('@/hooks/useMeals', () => ({
  useMeals: (...args: unknown[]) => mockUseMeals(...args),
}));

jest.mock('@/database/services/MealService', () => ({
  MealService: {
    toggleMealFavorite: (id: string) => mockToggleFavorite(id),
    archiveMeal: (id: string) => mockArchiveMeal(id),
    unarchiveMeal: (id: string) => mockUnarchiveMeal(id),
    deleteMeal: jest.fn(() => Promise.resolve()),
    getMealWithFoods: jest.fn(),
    createMealFromFoods: jest.fn(),
  },
}));

jest.mock('@/database/services/FoodService', () => ({ FoodService: {} }));
jest.mock('@/database/services/NutritionService', () => ({ NutritionService: {} }));
jest.mock('@/database/services/mealResolution', () => ({
  resolveMeals: jest.fn(async () => new Map()),
  withMealTotals: jest.fn(
    async (meals: { id: string; name?: string; description?: string; imageUrl?: string }[]) =>
      meals.map((meal) => ({
        meal,
        totals: { calories: 400, protein: 30, carbs: 40, fat: 12, fiber: 4 },
      }))
  ),
}));
jest.mock('@/database/database-instance', () => ({ database: {} }));
jest.mock('@/database/models/Meal', () => ({ __esModule: true, default: class {} }));
jest.mock('@/utils/coachAI', () => ({ reportAiError: jest.fn() }));

jest.mock('@/utils/snackbarService', () => ({
  showSnackbar: (...args: unknown[]) => mockShowSnackbar(...args),
}));
jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));
jest.mock('@/utils/inBackground', () => ({ inBackground: jest.fn() }));

jest.mock('@/context/SnackbarContext', () => ({
  useSnackbar: () => ({ showSnackbar: jest.fn() }),
}));
jest.mock('@/context/ConfettiInteractionsContext', () => ({
  ConfettiActivity: {
    FIRST_MEAL_CREATED: 'FIRST_MEAL_CREATED',
    FIRST_NUTRITION_LOG: 'FIRST_NUTRITION_LOG',
  },
}));
jest.mock('@/hooks/useConfettiTrigger', () => ({
  useConfettiTrigger: () => ({ triggerConfetti: jest.fn(), showConfetti: false }),
}));
jest.mock('@/hooks/useFoodMass', () => ({
  useFoodMass: () => ({ formatMass: (g: number) => `${g}g` }),
}));
jest.mock('@/hooks/useFormatAppNumber', () => ({
  useFormatAppNumber: () => ({ formatRoundedDecimal: mockFormatRoundedDecimal }),
}));
jest.mock('@/hooks/useKeepScreenAwake', () => ({ useKeepScreenAwake: jest.fn() }));
jest.mock('@/hooks/useNativeShareText', () => ({
  useNativeShareText: () => ({ shareText: jest.fn() }),
}));
jest.mock('@/hooks/useNestedModalGuard', () => ({
  NestedModalScope: ({ children }: { children: ReactNode }) => <>{children}</>,
  useCloseAfterNestedModals: (onClose: () => void) => ({ closeAfterNested: onClose }),
}));
jest.mock('@/hooks/useSettings', () => ({
  useSettings: () => ({ isAiConfigured: false }),
}));
jest.mock('@/hooks/useShareLink', () => ({
  useShareLink: () => ({ shareLinkLines: jest.fn(async () => []) }),
}));
jest.mock('@/components/CameraView', () => ({ useHasCamera: () => false }));
jest.mock('@/services/AiService', () => ({ __esModule: true, default: {} }));

jest.mock('@/components/FilterTabs', () => ({
  FilterTabs: ({
    tabs,
    activeTab,
    onTabChange,
  }: {
    tabs: { id: string; label: string }[];
    activeTab: string;
    onTabChange: (id: string) => void;
  }) => (
    <div>
      {tabs.map((tab) => (
        <button
          key={tab.id}
          type="button"
          role="tab"
          aria-selected={activeTab === tab.id}
          onClick={() => onTabChange(tab.id)}
        >
          {tab.label}
        </button>
      ))}
    </div>
  ),
}));

jest.mock('@/components/cards/MealItemCard', () => ({
  MealItemCard: ({
    title,
    onMenuPress,
    onToggleFavorite,
  }: {
    title: string;
    onMenuPress: () => void;
    onToggleFavorite?: () => void;
  }) => (
    <div>
      <span>{title}</span>
      {onToggleFavorite ? (
        <button type="button" onClick={onToggleFavorite}>
          Bookmark
        </button>
      ) : null}
      <button type="button" onClick={onMenuPress}>
        {`menu:${title}`}
      </button>
    </div>
  ),
}));

jest.mock('@/components/nutrition/MealPhotoAttachments', () => ({
  MealPhotoAttachments: () => null,
}));

jest.mock('@/utils/file', () => ({}));

jest.mock('@/components/BottomPopUpMenu', () => ({
  BottomPopUpMenu: ({
    visible,
    title,
    items,
  }: {
    visible: boolean;
    title: string;
    items?: { title: string; description?: string; onPress: () => void }[];
  }) =>
    visible ? (
      <div role="dialog" aria-label={title}>
        {items?.map((item) => (
          <button key={item.title} type="button" onClick={item.onPress}>
            <span>{item.title}</span>
            {item.description ? <span>{item.description}</span> : null}
          </button>
        ))}
      </div>
    ) : null,
}));

jest.mock('@/components/theme/EmptyStateCard', () => ({
  EmptyStateCard: ({ title, description }: { title: string; description: string }) => (
    <div>
      <span>{title}</span>
      <span>{description}</span>
    </div>
  ),
}));
jest.mock('@/components/theme/HeaderCreateButton', () => ({ HeaderCreateButton: () => null }));
jest.mock('@/components/theme/ListAddButton', () => ({ ListAddButton: () => null }));
jest.mock('@/components/theme/TextInput', () => ({
  TextInput: ({
    value,
    onChangeText,
    placeholder,
  }: {
    value: string;
    onChangeText: (text: string) => void;
    placeholder?: string;
  }) => (
    <input
      aria-label={placeholder ?? 'search'}
      value={value}
      onChange={(event) => onChangeText(event.target.value)}
    />
  ),
}));

jest.mock('@/components/modals/FullScreenModal', () => ({
  FullScreenModal: ({ visible, children }: { visible: boolean; children: ReactNode }) =>
    visible ? <div>{children}</div> : null,
}));
jest.mock('@/components/modals/AddMealModal', () => ({ AddMealModal: () => null }));
jest.mock('@/components/modals/AINutritionTrackingContextModal', () => ({
  AINutritionTrackingContextModal: () => null,
}));
jest.mock('@/components/modals/ConfirmationModal', () => ({ ConfirmationModal: () => null }));
jest.mock('@/components/modals/CreateMealModal', () => ({ CreateMealModal: () => null }));
jest.mock('@/components/modals/GeneratedMealModal', () => ({ GeneratedMealModal: () => null }));
jest.mock('@/components/modals/DynamicMealCreatorModal', () => ({
  __esModule: true,
  default: () => null,
}));
jest.mock('@/components/modals/FoodMealTrackingDetailsModal', () => ({
  FoodMealTrackingDetailsModal: () => null,
}));
jest.mock('@/components/modals/OpticalReceiveModal', () => ({ OpticalReceiveModal: () => null }));
jest.mock('@/components/modals/ShareOpticalSendModal', () => ({
  ShareOpticalSendModal: () => null,
}));

const ACTIVE_MEAL = { id: 'meal-active-1', name: 'Chicken Bowl', description: '' };
const ARCHIVED_MEAL = { id: 'meal-archived-1', name: 'Old Oats', description: '' };
const ACTIVE_MEALS = [ACTIVE_MEAL];
const ARCHIVED_MEALS = [ARCHIVED_MEAL];
const EMPTY_MEALS_LIST: never[] = [];

describe('MyMealsModal archive and unarchive', () => {
  beforeEach(() => {
    mockRefresh.mockClear();
    mockArchiveMeal.mockClear();
    mockUnarchiveMeal.mockClear();
    mockShowSnackbar.mockClear();
    mockUseMeals.mockImplementation((params?: { scope?: 'active' | 'archived' }) => ({
      meals: params?.scope === 'archived' ? ARCHIVED_MEALS : ACTIVE_MEALS,
      isLoading: false,
      isLoadingMore: false,
      hasMore: false,
      loadMore: jest.fn(() => Promise.resolve()),
      refresh: mockRefresh,
    }));
  });

  it('toggles a bookmark without tracking and hides the control on archived meals', async () => {
    render(<MyMealsModal visible onClose={jest.fn()} />);
    fireEvent.click(await screen.findByText('Bookmark'));
    expect(mockToggleFavorite).toHaveBeenCalledWith(ACTIVE_MEAL.id);
    fireEvent.click(screen.getByRole('tab', { name: 'meals.filters.archived' }));
    await screen.findByText(ARCHIVED_MEAL.name);
    expect(screen.queryByText('Bookmark')).toBeNull();
  });

  it('keeps the cards on screen while it re-reads a changed meal', async () => {
    const onClose = jest.fn();
    const { rerender } = render(<MyMealsModal visible onClose={onClose} />);
    await screen.findByText('Chicken Bowl');

    jest.mocked(withMealTotals).mockReturnValueOnce(new Promise(() => {}));
    const reread = [ACTIVE_MEAL];
    mockUseMeals.mockImplementation(() => ({
      meals: reread,
      isLoading: false,
      isLoadingMore: false,
      hasMore: false,
      loadMore: jest.fn(() => Promise.resolve()),
      refresh: mockRefresh,
    }));
    await act(async () => rerender(<MyMealsModal visible onClose={onClose} />));

    expect(screen.getByText('Chicken Bowl')).toBeTruthy();
    expect(screen.queryByText('meals.loadingMeals')).toBeNull();
  });

  it('renders the Archived tab and switches useMeals scope between active and archived', async () => {
    render(<MyMealsModal visible onClose={jest.fn()} />);

    expect(mockUseMeals).toHaveBeenLastCalledWith(expect.objectContaining({ scope: 'active' }));
    expect(await screen.findByText('Chicken Bowl')).toBeTruthy();

    const archivedTab = screen.getByRole('tab', { name: 'meals.filters.archived' });
    fireEvent.click(archivedTab);

    expect(mockUseMeals).toHaveBeenLastCalledWith(expect.objectContaining({ scope: 'archived' }));
    expect(await screen.findByText('Old Oats')).toBeTruthy();
    expect(screen.queryByText('Chicken Bowl')).toBeNull();

    fireEvent.click(screen.getByRole('tab', { name: 'meals.filters.all' }));
    expect(mockUseMeals).toHaveBeenLastCalledWith(expect.objectContaining({ scope: 'active' }));
    expect(await screen.findByText('Chicken Bowl')).toBeTruthy();
  });

  it('filters archived meals only by searchQuery, not by meal tags', async () => {
    render(<MyMealsModal visible onClose={jest.fn()} />);
    await screen.findByText('Chicken Bowl');

    fireEvent.click(screen.getByRole('tab', { name: 'meals.filters.archived' }));
    expect(await screen.findByText('Old Oats')).toBeTruthy();

    const searchInput = screen.getByLabelText('meals.searchPlaceholder');
    fireEvent.change(searchInput, { target: { value: 'oats' } });
    expect(screen.getByText('Old Oats')).toBeTruthy();

    fireEvent.change(searchInput, { target: { value: 'nonexistent' } });
    expect(screen.queryByText('Old Oats')).toBeNull();
    expect(screen.getByText('meals.noMealsFound')).toBeTruthy();
  });

  it('shows archived empty state copy when the Archived tab has no meals', async () => {
    mockUseMeals.mockImplementation((params?: { scope?: 'active' | 'archived' }) => ({
      meals: params?.scope === 'archived' ? EMPTY_MEALS_LIST : ACTIVE_MEALS,
      isLoading: false,
      isLoadingMore: false,
      hasMore: false,
      loadMore: jest.fn(() => Promise.resolve()),
      refresh: mockRefresh,
    }));

    render(<MyMealsModal visible onClose={jest.fn()} />);
    await screen.findByText('Chicken Bowl');

    fireEvent.click(screen.getByRole('tab', { name: 'meals.filters.archived' }));

    expect(await screen.findByText('meals.noArchivedMeals')).toBeTruthy();
    expect(screen.getByText('meals.noArchivedMealsDescription')).toBeTruthy();
  });

  it('offers Archive meal in the default tab and archives with undo support', async () => {
    render(<MyMealsModal visible onClose={jest.fn()} />);

    fireEvent.click(await screen.findByText('menu:Chicken Bowl'));

    expect(screen.getByText('meals.archive')).toBeTruthy();
    expect(screen.getByText('meals.archiveDescription')).toBeTruthy();
    expect(screen.queryByText('meals.unarchive')).toBeNull();

    fireEvent.click(screen.getByText('meals.archive'));

    await waitFor(() => {
      expect(mockArchiveMeal).toHaveBeenCalledWith('meal-active-1');
    });
    expect(mockRefresh).toHaveBeenCalledTimes(1);
    expect(mockShowSnackbar).toHaveBeenCalledWith(
      'success',
      'meals.archiveSuccess',
      expect.objectContaining({
        action: 'snackbar.undo',
        onAction: expect.any(Function),
      })
    );

    const snackbarOptions = mockShowSnackbar.mock.calls[0][2] as { onAction: () => void };
    snackbarOptions.onAction();
    await waitFor(() => {
      expect(mockUnarchiveMeal).toHaveBeenCalledWith('meal-active-1');
    });
    expect(mockRefresh).toHaveBeenCalledTimes(2);
  });

  it('offers Unarchive meal in the Archived tab and unarchives with undo support', async () => {
    render(<MyMealsModal visible onClose={jest.fn()} />);
    await screen.findByText('Chicken Bowl');

    fireEvent.click(screen.getByRole('tab', { name: 'meals.filters.archived' }));
    fireEvent.click(await screen.findByText('menu:Old Oats'));

    expect(screen.getByText('meals.unarchive')).toBeTruthy();
    expect(screen.getByText('meals.unarchiveDescription')).toBeTruthy();
    expect(screen.queryByText('meals.archive')).toBeNull();

    fireEvent.click(screen.getByText('meals.unarchive'));

    await waitFor(() => {
      expect(mockUnarchiveMeal).toHaveBeenCalledWith('meal-archived-1');
    });
    expect(mockRefresh).toHaveBeenCalledTimes(1);
    expect(mockShowSnackbar).toHaveBeenCalledWith(
      'success',
      'meals.unarchiveSuccess',
      expect.objectContaining({
        action: 'snackbar.undo',
        onAction: expect.any(Function),
      })
    );

    const snackbarOptions = mockShowSnackbar.mock.calls[0][2] as { onAction: () => void };
    snackbarOptions.onAction();
    await waitFor(() => {
      expect(mockArchiveMeal).toHaveBeenCalledWith('meal-archived-1');
    });
    expect(mockRefresh).toHaveBeenCalledTimes(2);
  });
});

describe('MyMealsModal favourite from the meal options menu', () => {
  const ADD_FAVORITE = 'food.meals.manageMealData.addToFavorites';
  const REMOVE_FAVORITE = 'food.meals.manageMealData.removeFromFavorites';
  const FAVORITE_MEAL = {
    id: 'meal-fav-1',
    name: 'Protein Oats',
    description: '',
    isFavorite: true,
  };

  beforeEach(() => {
    mockToggleFavorite.mockClear();
    mockRefresh.mockClear();
    mockUseMeals.mockImplementation((params?: { scope?: 'active' | 'archived' }) => ({
      meals: params?.scope === 'archived' ? ARCHIVED_MEALS : [ACTIVE_MEAL, FAVORITE_MEAL],
      isLoading: false,
      isLoadingMore: false,
      hasMore: false,
      loadMore: jest.fn(() => Promise.resolve()),
      refresh: mockRefresh,
    }));
  });

  it('offers Add to favourites for a meal that is not a favourite and toggles it', async () => {
    render(<MyMealsModal visible onClose={jest.fn()} />);

    fireEvent.click(await screen.findByText('menu:Chicken Bowl'));

    expect(screen.getByText(ADD_FAVORITE)).toBeTruthy();
    expect(screen.queryByText(REMOVE_FAVORITE)).toBeNull();

    fireEvent.click(screen.getByText(ADD_FAVORITE));

    expect(mockToggleFavorite).toHaveBeenCalledTimes(1);
    expect(mockToggleFavorite).toHaveBeenCalledWith(ACTIVE_MEAL.id);
    expect(screen.queryByText(ADD_FAVORITE)).toBeNull();
  });

  it('offers Remove from favourites for a favourite meal and toggles it', async () => {
    render(<MyMealsModal visible onClose={jest.fn()} />);

    fireEvent.click(await screen.findByText('menu:Protein Oats'));

    expect(screen.getByText(REMOVE_FAVORITE)).toBeTruthy();
    expect(screen.queryByText(ADD_FAVORITE)).toBeNull();

    fireEvent.click(screen.getByText(REMOVE_FAVORITE));

    expect(mockToggleFavorite).toHaveBeenCalledTimes(1);
    expect(mockToggleFavorite).toHaveBeenCalledWith(FAVORITE_MEAL.id);
  });

  it('leaves the favourite item out of the Archived tab menu', async () => {
    render(<MyMealsModal visible onClose={jest.fn()} />);
    await screen.findByText('menu:Chicken Bowl');

    fireEvent.click(screen.getByRole('tab', { name: 'meals.filters.archived' }));
    fireEvent.click(await screen.findByText('menu:Old Oats'));

    expect(screen.getByText('meals.unarchive')).toBeTruthy();
    expect(screen.queryByText(ADD_FAVORITE)).toBeNull();
    expect(screen.queryByText(REMOVE_FAVORITE)).toBeNull();
    expect(mockToggleFavorite).not.toHaveBeenCalled();
  });
});

jest.mock('@/components/modals/MealPrepModal', () => ({ MealPrepModal: () => null }));
jest.mock('@/components/nutrition/mealPrep/MealPlanningEntry', () => ({
  MealPlanningEntry: () => null,
}));
