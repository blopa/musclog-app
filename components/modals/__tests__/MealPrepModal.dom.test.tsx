import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';

import { MealPrepModal } from '@/components/modals/MealPrepModal';
import { PlannedFoodSection } from '@/components/nutrition/mealPrep/PlannedFoodSection';

jest.setTimeout(15000);

const mockList = jest.fn();
const mockSetPlanningEnabled = jest.fn(async (_value: boolean) => {});
const mockLogPortion = jest.fn(async (_params: unknown) => {});
const mockLogReservation = jest.fn(async (_params: unknown) => {});
const mockSaveReservations = jest.fn(async (_params: unknown) => {});
const mockSaveShoppingItem = jest.fn(async (_params: unknown) => {});
const mockShoppingList = jest.fn<Promise<unknown[]>, [unknown?]>(async () => []);
const mockUndo = jest.fn();
const mockObserver = jest.fn(() => () => {});
const mockSuggest = jest.fn();
const mockSaveSuggested = jest.fn();
const mockGenerateDraft = jest.fn();
const mockSaveDraft = jest.fn();
const mockResolveDraft = jest.fn();
const mockLocalFoods = jest.fn();
let mockAiEnabled = false;
let mockPlated = false;

jest.mock('lucide-react-native', () => {
  const icon = () => null;
  return new Proxy(
    { __esModule: true },
    {
      get: (_target, key) => (key === '__esModule' ? true : icon),
    }
  );
});
jest.mock('@/services/mealPrepSuggestions', () => ({
  getMealPrepSuggestions: (input: unknown) => mockSuggest(input),
}));
jest.mock('@/services/mealPrepDraft', () => ({
  generateMealPrepDraft: (input: unknown) => mockGenerateDraft(input),
  saveMealPrepDraft: (draft: unknown, servings: number) => mockSaveDraft(draft, servings),
  resolveMealPrepDraftIngredient: (draft: unknown, index: number, foodId: string) =>
    mockResolveDraft(draft, index, foodId),
}));
jest.mock('@/database/services/FoodService', () => ({
  FoodService: { searchFoods: (term: string, options: unknown) => mockLocalFoods(term, options) },
}));
jest.mock('@/hooks/useEnergyUnit', () => ({
  useEnergyUnit: () => ({ formatEnergyWithUnit: (kcal: number) => kcal + ' kcal' }),
}));
jest.mock('@/services/mealPrep', () => ({
  mealPrep: {
    list: () => mockList(),
    setPlanningEnabled: (value: boolean) => mockSetPlanningEnabled(value),
    subscribe: (...args: []) => mockObserver(...args),
    logPortion: (params: unknown) => mockLogPortion(params),
    logReservation: (params: unknown) => mockLogReservation(params),
    saveReservations: (params: unknown) => mockSaveReservations(params),
    saveSuggestedReservation: (params: unknown) => mockSaveSuggested(params),
    saveShoppingItem: (params: unknown) => mockSaveShoppingItem(params),
    shoppingList: (params: unknown) => mockShoppingList(params),
  },
}));
jest.mock('@/utils/undoSnackbar', () => ({
  showUndoSnackbar: (props: unknown) => mockUndo(props),
}));
jest.mock('@/components/modals/ExternalMealPlanModal', () => ({
  ExternalMealPlanModal: () => <div data-testid="meal-plan-import">External import</div>,
}));
jest.mock('@/components/modals/ConfirmationModal', () => ({ ConfirmationModal: () => null }));
jest.mock('@/context/SnackbarContext', () => ({
  useSnackbar: () => ({ showSnackbar: jest.fn() }),
}));
jest.mock('@/database/services/SettingsService', () => ({ SettingsService: {} }));
jest.mock('@/hooks/useTheme', () => ({
  useTheme: () => require('@/theme').resolveTheme('kinetic-scope', { isPlated: mockPlated }),
}));
jest.mock('@/hooks/useDisplayFont', () => ({ useDisplayFont: () => undefined }));
jest.mock('@/hooks/useSettings', () => ({
  useSettings: () => ({ intuitiveEatingMode: false, isAiConfigured: mockAiEnabled }),
}));
jest.mock('@/hooks/useMeals', () => ({ useMeals: () => ({ meals: [], refresh: jest.fn() }) }));
jest.mock('@/database/services/mealResolution', () => ({
  resolveMeals: jest.fn(async () => new Map()),
}));
jest.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, opts?: Record<string, string>) =>
      (opts?.defaultValue ?? key).replace(/{{(.*?)}}/g, (_, field: string) =>
        String(opts?.[field] ?? '')
      ),
    i18n: { language: 'en-US' },
  }),
}));
jest.mock('@/components/modals/DatePickerInput', () => ({ DatePickerInput: () => null }));
jest.mock('@/components/modals/DatePickerModal', () => ({ DatePickerModal: () => null }));
jest.mock('@/components/modals/TimePickerInput', () => ({ TimePickerInput: () => null }));
jest.mock('@/components/modals/TimePickerModal', () => ({ TimePickerModal: () => null }));
jest.mock('@/components/modals/FullScreenModal', () => ({
  FullScreenModal: ({
    title,
    onClose,
    footer,
    children,
  }: {
    title: string;
    onClose?: () => void;
    footer?: ReactNode;
    children: ReactNode;
  }) => (
    <section aria-label={title}>
      <h2>{title}</h2>
      <button type="button" onClick={onClose} aria-label={`Back from ${title}`} />
      {children}
      {footer}
    </section>
  ),
}));
jest.mock('@/components/BottomPopUp', () => ({
  BottomPopUp: jest.requireMock('@/components/modals/FullScreenModal').FullScreenModal,
}));
jest.mock('@/components/theme/Chip', () => ({
  Chip: ({
    label,
    selected,
    onPress,
    role,
  }: {
    label: string;
    selected?: boolean;
    onPress?: () => void;
    role: string;
  }) => (
    <button role={role} type="button" aria-checked={selected} onClick={onPress}>
      {label}
    </button>
  ),
}));
jest.mock('@/components/theme/Button', () => ({
  Button: ({
    label,
    onPress,
    disabled,
  }: {
    label: string;
    onPress?: () => void;
    disabled?: boolean;
  }) => (
    <button type="button" disabled={disabled} onClick={onPress}>
      {label}
    </button>
  ),
}));
jest.mock('@/components/theme/TextButton', () => ({
  TextButton: ({
    label,
    onPress,
    disabled,
  }: {
    label: string;
    onPress?: () => void;
    disabled?: boolean;
  }) => (
    <button type="button" disabled={disabled} onClick={onPress}>
      {label}
    </button>
  ),
}));
jest.mock('@/components/theme/TextInput', () => ({
  TextInput: ({
    label,
    value,
    onChangeText,
  }: {
    label: string;
    value: string;
    onChangeText?: (text: string) => void;
  }) => (
    <label>
      {label}
      <input value={value} onChange={(event) => onChangeText?.(event.target.value)} />
    </label>
  ),
}));
jest.mock('@/components/skin/SkinBox', () => ({
  SkinPressable: ({
    accessibilityLabel,
    children,
    onPress,
  }: {
    accessibilityLabel: string;
    children: ReactNode;
    onPress: () => void;
  }) => (
    <button aria-label={accessibilityLabel} type="button" onClick={onPress}>
      {children}
    </button>
  ),
}));
jest.mock('@/components/skin/SkinSurface', () => ({
  SkinSurface: ({ children }: { children: ReactNode }) => (
    <div data-testid="plated-card">{children}</div>
  ),
}));
jest.mock('@/components/skin/Sticker', () => ({
  Sticker: ({ children }: { children: (ink: string) => ReactNode }) => children('#000'),
}));
jest.mock('@/components/skin/SkinReadout', () => ({
  SkinReadout: ({ children }: { children: ReactNode }) => <article>{children}</article>,
}));
jest.mock('@/components/theme/SectionLabel', () => ({
  SectionLabel: ({ children }: { children: ReactNode }) => <h3>{children}</h3>,
}));
jest.mock('@/lang/lang', () => ({ DEFAULT_LANG: 'en-US', default: { t: (key: string) => key } }));

const batch = {
  id: 'batch-1',
  recipeId: 'recipe-bowl',
  name: 'Rice bowl',
  cookedOn: '2026-12-19',
  multiplier: 1,
  servings: 4,
  remaining: 4,
  unassigned: 4,
  cookedGrams: 1600,
  ingredients: [],
  portions: [],
  closed: false,
};
const reservation = {
  id: 'plan-1',
  recipeId: 'recipe-bowl',
  name: 'Planned rice bowl',
  date: '2026-12-19',
  mealType: 'lunch',
  servings: 1,
  status: 'planned',
} as const;

beforeEach(() => {
  jest.clearAllMocks();
  mockAiEnabled = false;
  mockPlated = false;
  mockSuggest.mockResolvedValue([]);
  mockSaveSuggested.mockResolvedValue(undefined);
  mockSaveDraft.mockResolvedValue(undefined);
  mockList.mockResolvedValue({
    batches: [batch],
    cookPlans: [],
    reservations: [reservation],
    budgets: [],
  });
});

it.each([
  ['batches', 'Track a batch', 'Servings it made'],
  ['cooks', 'Plan to cook', 'Expected servings'],
] as const)('explains the recipe multiplier in %s', async (tab, action, servingsLabel) => {
  await act(async () => {
    render(<MealPrepModal initialTab={tab} onClose={jest.fn()} />);
  });

  fireEvent.click(screen.getByRole('button', { name: action }));
  expect(screen.getByRole('textbox', { name: 'Recipe multiplier' })).not.toBeNull();
  expect(screen.getByRole('textbox', { name: servingsLabel })).not.toBeNull();
  expect(
    screen.getByText('1× uses the recipe as written. Enter 2 to double it or 0.5 to halve it.')
  ).not.toBeNull();
});

it('opens separate tools from the hub and keeps filters scoped to cooked batches', async () => {
  const close = jest.fn();
  await act(async () => render(<MealPrepModal initialTab="hub" onClose={close} />));

  expect(screen.queryAllByRole('radio')).toHaveLength(0);
  fireEvent.click(screen.getByRole('button', { name: 'Cooked batches' }));
  expect(screen.getAllByRole('radio').map((chip) => chip.textContent)).toEqual([
    'Active batches',
    'History',
  ]);
  fireEvent.click(screen.getByRole('button', { name: 'Back from Cooked batches' }));

  fireEvent.click(screen.getByRole('button', { name: 'Cook plans' }));
  expect(screen.queryAllByRole('radio')).toHaveLength(0);
  expect(screen.getByRole('button', { name: 'Plan to cook' })).not.toBeNull();
  await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Shopping list' })));
  expect(screen.getByRole('heading', { name: 'Shopping list' })).not.toBeNull();
  expect(screen.queryByRole('button', { name: 'Plan to cook' })).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Back from Shopping list' }));
  expect(screen.getByRole('heading', { name: 'Cook plans' })).not.toBeNull();

  fireEvent.click(screen.getByRole('button', { name: 'Back from Cook plans' }));
  fireEvent.click(screen.getByRole('button', { name: 'Planned meals' }));
  expect(screen.getByRole('button', { name: 'Build with ChatGPT or Claude' })).not.toBeNull();
  expect(screen.queryAllByRole('radio')).toHaveLength(0);
  fireEvent.click(screen.getByRole('button', { name: 'Back from Planned meals' }));
  expect(close).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Back from Meal planning' }));
  expect(close).toHaveBeenCalledTimes(1);
});

it.each([false, true])('styles the passive meal summary only with Plated=%s', async (plated) => {
  mockPlated = plated;
  await act(async () =>
    render(
      <MealPrepModal initialTab="agenda" initialDate={new Date(2026, 11, 19)} onClose={jest.fn()} />
    )
  );
  expect(screen.queryAllByTestId('plated-card')).toHaveLength(plated ? 1 : 0);
  expect(screen.getByRole('button', { name: 'Move or replace meal' })).not.toBeNull();
});

it('logs a measured portion only after confirming and offers undo', async () => {
  const logged = jest.fn();
  await act(async () => {
    render(<MealPrepModal onClose={jest.fn()} onDiaryChanged={logged} />);
  });
  const button = screen.getByRole('button', { name: 'Log portion' });
  fireEvent.click(button);
  fireEvent.click(screen.getByRole('radio', { name: 'Grams' }));
  fireEvent.change(screen.getByRole('textbox', { name: 'Portion (g)' }), {
    target: { value: '1700' },
  });
  expect(
    (screen.getAllByRole('button', { name: 'Log portion' }).at(-1) as HTMLButtonElement).disabled
  ).toBe(true);
  expect(mockLogPortion).not.toHaveBeenCalled();
  fireEvent.change(screen.getByRole('textbox', { name: 'Portion (g)' }), {
    target: { value: '300' },
  });
  fireEvent.click(screen.getAllByRole('button', { name: 'Log portion' }).at(-1)!);
  await waitFor(() => {
    expect(mockLogPortion).toHaveBeenCalledTimes(1);
    expect(mockLogPortion).toHaveBeenLastCalledWith(
      expect.objectContaining({
        batchId: 'batch-1',
        quantity: 300,
        unit: 'grams',
      })
    );
    expect(logged).toHaveBeenCalledTimes(1);
    expect(mockUndo).toHaveBeenCalledTimes(1);
  });
}, 20000);

it('reserves multiple dates together before logging anything', async () => {
  render(
    <MealPrepModal onClose={jest.fn()} initialTab="agenda" initialDate={new Date(2026, 11, 19)} />
  );
  await screen.findByText('Planned rice bowl');
  fireEvent.click(screen.getByRole('button', { name: 'Plan a meal' }));
  fireEvent.click(screen.getByRole('checkbox', { name: 'Sun, Dec 20' }));
  fireEvent.click(screen.getByRole('button', { name: 'Save to plan' }));
  await waitFor(() =>
    expect(mockSaveReservations).toHaveBeenCalledWith([
      expect.objectContaining({ batchId: 'batch-1', date: '2026-12-19', servings: 1 }),
      expect.objectContaining({ batchId: 'batch-1', date: '2026-12-20', servings: 1 }),
    ])
  );
  expect(mockLogReservation).not.toHaveBeenCalled();
  expect(mockLogPortion).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Build with ChatGPT or Claude' }));
  expect(screen.getByTestId('meal-plan-import')).not.toBeNull();
});

it('shows only still-planned meals for the selected diary day', async () => {
  const onLog = jest.fn();
  await act(async () =>
    render(
      <PlannedFoodSection
        date="2020-12-19"
        onOpen={jest.fn()}
        onLog={onLog}
        reservations={[
          { ...reservation, date: '2020-12-19' },
          { ...reservation, id: 'logged', name: 'Already eaten', status: 'logged' },
          { ...reservation, id: 'future', name: 'Not this day', date: '2026-12-20' },
        ]}
      />
    )
  );
  expect(screen.getByText('Not logged')).not.toBeNull();
  expect(screen.queryByText('Already eaten')).toBeNull();
  expect(screen.queryByText('Not this day')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Log portion' }));
  expect(onLog).toHaveBeenCalledWith('plan-1');
});

it('pauses planning without modifying the saved meals or diary', async () => {
  mockList.mockResolvedValue({
    batches: [batch],
    cookPlans: [],
    reservations: [reservation],
    budgets: [],
    planningEnabled: false,
  });
  render(
    <MealPrepModal onClose={jest.fn()} initialTab="agenda" initialDate={new Date(2026, 11, 19)} />
  );
  await screen.findByText(
    'Planning is paused. Your meals are saved and nothing in the diary has changed.'
  );
  expect((screen.getByRole('button', { name: 'Plan a meal' }) as HTMLButtonElement).disabled).toBe(
    true
  );
  expect(screen.getByText('Planned rice bowl')).not.toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Resume meal planning' }));
  await waitFor(() => expect(mockSetPlanningEnabled).toHaveBeenCalledWith(true));
  expect(mockLogPortion).not.toHaveBeenCalled();
  expect(mockLogReservation).not.toHaveBeenCalled();
});

it('keeps shopping changes separate from the food diary', async () => {
  mockShoppingList.mockResolvedValue([
    {
      id: 'food-1',
      name: 'Rice',
      quantity: 600,
      unit: 'g',
      checked: false,
      manual: false,
      sources: ['Rice bowl'],
      changed: true,
    },
  ]);
  await act(async () => {
    render(<MealPrepModal onClose={jest.fn()} initialTab="shopping" />);
  });
  expect(screen.getByText('A cook changed. Check this quantity again.')).not.toBeNull();
  fireEvent.click(screen.getByRole('checkbox', { name: 'Already have it' }));
  await waitFor(() =>
    expect(mockSaveShoppingItem).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'food-1', quantity: 600, checked: true })
    )
  );
  expect(mockLogPortion).not.toHaveBeenCalled();
  expect(mockLogReservation).not.toHaveBeenCalled();
}, 15000);

const nutrients = { calories: 500, protein: 30, carbs: 50, fat: 12, fiber: 5 };
const candidate = {
  key: 'batch:batch-1',
  kind: 'batch',
  batchId: 'batch-1',
  name: 'Prepared rice',
  servings: 1,
  availableServings: 1.5,
  nutrients,
  reasons: ['prepared', 'budget-fit'],
};
async function openSuggestions() {
  await act(async () => {
    render(
      <MealPrepModal onClose={jest.fn()} initialTab="agenda" initialDate={new Date(2026, 11, 20)} />
    );
  });
  await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Suggest a meal' })));
}

it('swaps and pins suggestions, then explicitly saves a single open slot without logging', async () => {
  mockSuggest.mockResolvedValue([
    candidate,
    {
      key: 'recipe:bowl',
      kind: 'recipe',
      recipeId: 'bowl',
      name: 'Favorite bowl',
      servings: 1,
      nutrients,
      reasons: ['favorite'],
    },
  ]);
  await openSuggestions();
  expect(screen.getByText('Prepared rice')).not.toBeNull();
  expect(mockSaveSuggested).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Swap' }));
  expect(screen.getByText('Favorite bowl')).not.toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Pin' }));
  expect((screen.getByRole('button', { name: 'Swap' }) as HTMLButtonElement).disabled).toBe(true);
  fireEvent.click(screen.getByRole('button', { name: 'Review meal' }));
  expect(mockSaveSuggested).not.toHaveBeenCalled();
  await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Add to plan' })));
  expect(mockSaveSuggested).toHaveBeenCalledWith({
    date: '2026-12-20',
    mealType: 'lunch',
    recipeId: 'bowl',
    servings: 1,
  });
  expect(mockLogPortion).not.toHaveBeenCalled();
  expect(mockLogReservation).not.toHaveBeenCalled();
}, 20000);

it('leaves occupied slots alone and handles a stale slot at confirmation', async () => {
  mockList.mockResolvedValue({
    batches: [batch],
    cookPlans: [],
    reservations: [{ ...reservation, date: '2026-12-20' }],
    budgets: [],
  });
  await openSuggestions();
  expect(screen.getByText('That slot already has a meal. Choose an open slot.')).not.toBeNull();
  expect(mockSuggest).not.toHaveBeenCalled();
  expect(mockSaveSuggested).not.toHaveBeenCalled();
  mockSuggest.mockResolvedValue([candidate]);
  mockSaveSuggested.mockRejectedValueOnce(
    Object.assign(new Error('occupied'), { name: 'MealPrepSlotOccupiedError' })
  );
  await act(async () => fireEvent.click(screen.getByRole('radio', { name: 'food.meals.dinner' })));
  fireEvent.click(screen.getByRole('button', { name: 'Review meal' }));
  await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Add to plan' })));
  expect(screen.getByRole('alert').textContent).toContain('That slot already has a meal');
  expect(mockLogReservation).not.toHaveBeenCalled();
}, 20000);

it('requires a draft review and lets unresolved ingredients be matched before saving', async () => {
  mockAiEnabled = true;
  const draft = {
    date: '2026-12-20',
    mealType: 'lunch',
    name: 'Draft bowl',
    servings: 1,
    ingredients: [{ name: 'Chickpeas', grams: 100, status: 'unresolved' }],
  };
  const reviewed = {
    ...draft,
    nutrients,
    ingredients: [{ ...draft.ingredients[0], status: 'matched', foodId: 'chickpeas' }],
  };
  mockGenerateDraft.mockResolvedValue(draft);
  mockLocalFoods.mockResolvedValue([{ id: 'chickpeas', name: 'Cooked chickpeas' }]);
  mockResolveDraft.mockResolvedValue(reviewed);
  await openSuggestions();
  await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Draft a new idea' })));
  expect(screen.getByText('Draft bowl')).not.toBeNull();
  expect((screen.getByRole('button', { name: 'Add to plan' }) as HTMLButtonElement).disabled).toBe(
    true
  );
  expect(mockSaveDraft).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Choose a saved food' }));
  await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Find foods' })));
  await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Cooked chickpeas' })));
  expect(mockResolveDraft).toHaveBeenCalledWith(draft, 0, 'chickpeas');
  expect(mockSaveDraft).not.toHaveBeenCalled();
  await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Add to plan' })));
  expect(mockSaveDraft).toHaveBeenCalledWith(reviewed, 1);
  expect(mockLogPortion).not.toHaveBeenCalled();
}, 20000);
