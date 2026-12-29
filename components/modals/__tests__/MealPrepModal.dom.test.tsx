import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import type { ReactNode } from 'react';

import { MealPrepModal } from '@/components/modals/MealPrepModal';
import { IngredientsPreview } from '@/components/nutrition/mealPrep/MealPrepFields';

jest.setTimeout(15000);

const mockList = jest.fn();
let mockPlated = false;
type BudgetTargets = {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
};
const mockPreviewBudgets = jest.fn(
  async (
    _input: unknown
  ): Promise<{
    targets: BudgetTargets | null;
    allocations: Record<string, BudgetTargets>;
    unallocated: BudgetTargets | null;
  }> => ({
    targets: null,
    allocations: {},
    unallocated: null,
  })
);
const mockSetPlanningEnabled = jest.fn(async (_value: boolean) => {});
const mockCreateBatch = jest.fn(async (_params: unknown) => {});
const mockLogPortion = jest.fn(async (_params: unknown) => {});
const mockLogReservation = jest.fn(async (_params: unknown) => {});
const mockSaveReservations = jest.fn(async (_params: unknown) => {});
const mockSaveShoppingItem = jest.fn(async (_params: unknown) => {});
const mockSkipReservation = jest.fn(async (_id: string) => {});
const mockShoppingList = jest.fn<Promise<unknown[]>, [unknown?]>(async () => []);
const mockUndo = jest.fn();
const mockObserver = jest.fn(() => () => {});
const mockRecipe = {
  id: 'recipe-bowl',
  name: 'Rice bowl',
  description: '',
  recipeServingsCount: 4,
};
let mockMeals = [mockRecipe];
const mockReloadMeals = jest.fn(async () => {});
const mockSuggest = jest.fn();
const mockSaveSuggested = jest.fn();
const mockGenerateDraft = jest.fn();
const mockSaveDraft = jest.fn();
const mockResolveDraft = jest.fn();
const mockLocalFoods = jest.fn();
const mockShareText = jest.fn(async (_message: string) => ({ action: 'sharedAction' }));
const mockHandleError = jest.fn();
let mockAiEnabled = false;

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
  useEnergyUnit: () => ({ formatEnergyWithUnit: (kcal: number) => `${kcal} kcal` }),
}));
jest.mock('@/services/mealPrep', () => ({
  mealPrep: {
    list: () => mockList(),
    previewBudgets: (input: unknown) => mockPreviewBudgets(input),
    setPlanningEnabled: (value: boolean) => mockSetPlanningEnabled(value),
    subscribe: (...args: []) => mockObserver(...args),
    createBatch: (params: unknown) => mockCreateBatch(params),
    logPortion: (params: unknown) => mockLogPortion(params),
    logReservation: (params: unknown) => mockLogReservation(params),
    saveReservations: (params: unknown) => mockSaveReservations(params),
    saveSuggestedReservation: (params: unknown) => mockSaveSuggested(params),
    saveShoppingItem: (params: unknown) => mockSaveShoppingItem(params),
    shoppingList: (params: unknown) => mockShoppingList(params),
    skipReservation: (id: string) => mockSkipReservation(id),
  },
}));
jest.mock('@/utils/undoSnackbar', () => ({
  showUndoSnackbar: (props: unknown) => mockUndo(props),
}));
jest.mock('@/components/modals/CreateMealModal', () => ({
  CreateMealModal: ({ onClose, onSave }: { onClose: () => void; onSave: () => void }) => (
    <div role="dialog" aria-label="Meal editor">
      <button onClick={onClose}>Cancel recipe</button>
      <button
        onClick={() => {
          onSave();
          onClose();
        }}
      >
        Save recipe
      </button>
    </div>
  ),
}));
jest.mock('@/components/modals/ExternalMealPlanModal', () => ({
  ExternalMealPlanModal: () => <div data-testid="meal-plan-import">External import</div>,
}));
jest.mock('@/components/modals/ConfirmationModal', () => ({
  ConfirmationModal: ({
    visible,
    title,
    message,
    confirmLabel,
    onConfirm,
    onClose,
  }: {
    visible: boolean;
    title: string;
    message: string;
    confirmLabel: string;
    onConfirm: () => Promise<void> | void;
    onClose: () => void;
  }) =>
    visible ? (
      <div role="dialog" aria-label={title}>
        <span>{message}</span>
        <button type="button" onClick={onConfirm}>
          {confirmLabel}
        </button>
        <button type="button" onClick={onClose}>
          cancel
        </button>
      </div>
    ) : null,
}));
jest.mock('@/context/SnackbarContext', () => ({
  useSnackbar: () => ({ showSnackbar: jest.fn() }),
}));
jest.mock('@/database/services/SettingsService', () => ({ SettingsService: {} }));
jest.mock('@/hooks/useTheme', () => ({
  useTheme: () => require('@/theme').resolveTheme('kinetic-scope', { isPlated: mockPlated }),
}));
jest.mock('platework/src/hooks/useDisplayFont', () => ({ useDisplayFont: () => undefined }));
jest.mock('@/hooks/useSettings', () => ({
  useSettings: () => ({
    intuitiveEatingMode: false,
    isAiConfigured: mockAiEnabled,
    units: 'metric',
  }),
}));
jest.mock('@/hooks/useMeals', () => ({
  useMeals: () => ({
    meals: mockMeals,
    refresh: mockReloadMeals,
  }),
}));
jest.mock('@/hooks/useNativeShareText', () => ({
  useNativeShareText: () => ({ shareText: (message: string) => mockShareText(message) }),
}));
jest.mock('@/utils/handleError', () => ({
  handleError: (...args: unknown[]) => mockHandleError(...args),
}));
jest.mock('@/database/services/mealResolution', () => ({
  resolveMeals: jest.fn(
    async () => new Map([['recipe-bowl', { textLines: [{ name: 'Rice', grams: 400 }] }]])
  ),
}));
jest.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, opts?: Record<string, string>) =>
      key === 'meals.prep.allocated'
        ? `${opts?.percent}% allocated`
        : key === 'meals.prep.gramsValue'
          ? `${opts?.amount ?? ''} g`
          : (opts?.defaultValue ?? key).replace(/{{(.*?)}}/g, (_, field: string) =>
              String(opts?.[field] ?? '')
            ),
    i18n: { language: 'en-US' },
  }),
}));
jest.mock('@/components/modals/DatePickerInput', () => ({
  DatePickerInput: ({ label, onPress }: { label?: string; onPress?: () => void }) => (
    <button type="button" onClick={onPress}>
      {label ?? 'food.foodDetails.date'}
    </button>
  ),
}));
jest.mock('@/components/modals/DatePickerModal', () => ({ DatePickerModal: () => null }));
jest.mock('@/components/modals/TimePickerInput', () => ({
  TimePickerInput: ({ label, onPress }: { label?: string; onPress?: () => void }) => (
    <button type="button" onClick={onPress}>
      {label ?? 'food.foodDetails.time'}
    </button>
  ),
}));
jest.mock('@/components/modals/TimePickerModal', () => ({ TimePickerModal: () => null }));
jest.mock('@/components/modals/FullScreenModal', () => ({
  FullScreenModal: ({
    title,
    onClose,
    headerRight,
    footer,
    children,
  }: {
    title: string;
    onClose?: () => void;
    headerRight?: ReactNode;
    footer?: ReactNode;
    children: ReactNode;
  }) => (
    <section aria-label={title}>
      <h2>{title}</h2>
      <button type="button" onClick={onClose} aria-label={`Back from ${title}`} />
      {headerRight}
      {children}
      {footer}
    </section>
  ),
}));
jest.mock('@/components/BottomPopUp', () => ({
  BottomPopUp: jest.requireMock('@/components/modals/FullScreenModal').FullScreenModal,
}));
jest.mock('@/components/BottomPopUpMenu', () => ({
  BottomPopUpMenu: ({
    visible,
    title,
    items,
    onClose,
  }: {
    visible: boolean;
    title: string;
    items?: { title: string; description?: string; testID?: string; onPress: () => void }[];
    onClose?: () => void;
  }) =>
    visible ? (
      <div role="dialog" aria-label={title}>
        <button type="button" aria-label={`Close ${title}`} onClick={onClose} />
        {items?.map((item) => (
          <button key={item.title} type="button" data-testid={item.testID} onClick={item.onPress}>
            <span>{item.title}</span>
            {item.description ? <span>{item.description}</span> : null}
          </button>
        ))}
      </div>
    ) : null,
}));
jest.mock('@/components/nutrition/mealPrep/PrepNavigation', () => ({
  PrepNavigation: ({ value, onChange }: { value: string; onChange: (id: string) => void }) => (
    <div role="tablist">
      {(['plan', 'batches', 'cooks', 'shopping'] as const).map((id) => (
        <button
          key={id}
          type="button"
          role="tab"
          aria-selected={value === id}
          onClick={() => onChange(id)}
        >
          {`meals.prep.tab${id[0].toUpperCase()}${id.slice(1)}`}
        </button>
      ))}
    </div>
  ),
}));
jest.mock('platework/src/components/OptionsSelector', () => ({
  OptionsSelector: ({
    options,
    selectedId,
    onSelect,
  }: {
    options: { id: string; label: string; description?: string }[];
    selectedId?: string;
    onSelect: (id: string) => void;
  }) => (
    <div>
      {options.map((option) => (
        <button
          key={option.id}
          type="button"
          aria-pressed={selectedId === option.id}
          onClick={() => onSelect(option.id)}
        >
          <span>{option.label}</span>
          {option.description ? <span>{option.description}</span> : null}
        </button>
      ))}
    </div>
  ),
}));
jest.mock('platework/src/components/GenericCard', () => ({
  GenericCard: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));
jest.mock('@/components/modals/PickerFieldSurface', () => ({
  PickerFieldSurface: ({
    onPress,
    disabled,
    children,
  }: {
    onPress: () => void;
    disabled?: boolean;
    children: ReactNode;
  }) => (
    <button type="button" disabled={disabled} onClick={onPress}>
      {children}
    </button>
  ),
}));
jest.mock('platework/src/components/PickerButton', () => ({
  PickerButton: ({
    label,
    onPress,
    testID,
  }: {
    label: string;
    onPress: () => void;
    testID?: string;
  }) => (
    <button type="button" data-testid={testID} onClick={onPress}>
      {label}
    </button>
  ),
}));
jest.mock('platework/src/components/HeaderMenuButton', () => ({
  HeaderMenuButton: ({
    accessibilityLabel,
    onPress,
    testID,
  }: {
    accessibilityLabel?: string;
    onPress: () => void;
    testID?: string;
  }) => (
    <button type="button" aria-label={accessibilityLabel} data-testid={testID} onClick={onPress} />
  ),
}));
jest.mock('platework/src/components/IconBadge', () => ({
  IconBadge: () => null,
}));
jest.mock('platework/src/components/IconButton', () => ({
  IconButton: ({
    accessibilityLabel,
    onPress,
    disabled,
    testID,
  }: {
    accessibilityLabel: string;
    onPress?: () => void;
    disabled?: boolean;
    testID?: string;
  }) => (
    <button
      type="button"
      aria-label={accessibilityLabel}
      disabled={disabled}
      data-testid={testID}
      onClick={onPress}
    />
  ),
}));
jest.mock('platework/src/components/ListRow', () => ({
  ListRow: ({
    title,
    onPress,
    disabled,
  }: {
    title: string;
    onPress?: () => void;
    disabled?: boolean;
  }) => (
    <button type="button" disabled={disabled} onClick={onPress}>
      {title}
    </button>
  ),
}));
jest.mock('platework/src/components/ProgressBar', () => ({
  ProgressBar: ({ percent }: { percent: number }) => (
    <div role="progressbar" aria-valuenow={percent} />
  ),
}));
jest.mock('platework/src/components/SegmentedControl', () => ({
  SegmentedControl: ({
    options,
    value,
    onValueChange,
  }: {
    options: { value: string; label: string }[];
    value: string;
    onValueChange: (value: string) => void;
  }) => (
    <div role="radiogroup">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          role="radio"
          aria-checked={value === option.value}
          onClick={() => onValueChange(option.value)}
        >
          {option.label}
        </button>
      ))}
    </div>
  ),
}));
jest.mock('platework/src/components/StepperInput', () => ({
  StepperInput: ({
    label,
    value,
    onChangeValue,
    onIncrement,
    onDecrement,
  }: {
    label: string;
    value: number;
    onChangeValue?: (newValue: number) => void;
    onIncrement: () => void;
    onDecrement: () => void;
  }) => (
    <div>
      <label>
        {label}
        <input
          value={String(value)}
          onChange={(event) => {
            const next = Number(event.target.value);
            if (Number.isFinite(next)) {
              onChangeValue?.(next);
            }
          }}
        />
      </label>
      <button type="button" aria-label={`decrease ${label}`} onClick={onDecrement} />
      <button type="button" aria-label={`increase ${label}`} onClick={onIncrement} />
    </div>
  ),
}));
jest.mock('platework/src/components/ToggleInput', () => ({
  ToggleInput: ({
    items,
  }: {
    items: {
      key: string;
      label: string;
      subtitle?: string;
      value: boolean;
      onValueChange: (value: boolean) => void;
      disabled?: boolean;
    }[];
  }) => (
    <div>
      {items.map((item) => (
        <button
          key={item.key}
          type="button"
          role="switch"
          aria-checked={item.value}
          disabled={item.disabled}
          onClick={() => item.onValueChange(!item.value)}
        >
          <span>{item.label}</span>
          {item.subtitle ? <span>{item.subtitle}</span> : null}
        </button>
      ))}
    </div>
  ),
}));
jest.mock('platework/src/components/Chip', () => ({
  Chip: ({
    label,
    selected,
    onPress,
    role = 'radio',
    testID,
  }: {
    label: string;
    selected?: boolean;
    onPress?: () => void;
    role?: string;
    testID?: string;
  }) => (
    <button
      role={role}
      type="button"
      aria-checked={selected}
      data-testid={testID}
      onClick={onPress}
    >
      {label}
    </button>
  ),
}));
jest.mock('platework/src/components/Button', () => ({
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
jest.mock('platework/src/components/TextButton', () => ({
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
jest.mock('platework/src/components/TextInput', () => ({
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
jest.mock('platework/src/components/SectionLabel', () => ({
  SectionLabel: ({ children }: { children: ReactNode }) => <h3>{children}</h3>,
}));
jest.mock('@/lang/lang', () => ({ DEFAULT_LANG: 'en-US', default: { t: (key: string) => key } }));

it('renders the ingredients preview in plated mode with scaled amounts', () => {
  mockPlated = true;
  try {
    render(
      <IngredientsPreview
        lines={[{ name: 'A very long ingredient name that should remain visible', grams: 500 }]}
        factor={3}
      />
    );
    expect(screen.getByRole('heading', { name: 'meals.prep.ingredientsPreview' })).toBeTruthy();
    expect(screen.getByText('A very long ingredient name that should remain visible')).toBeTruthy();
    expect(screen.getByText('1,500 g')).toBeTruthy();
  } finally {
    mockPlated = false;
  }
});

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
  mockMeals = [mockRecipe];
  mockPreviewBudgets.mockResolvedValue({ targets: null, allocations: {}, unallocated: null });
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

it('can create a recipe from the planner and pick it without leaving the current tab', async () => {
  render(<MealPrepModal initialTab="cooks" onClose={jest.fn()} />);
  const openEditor = () => {
    fireEvent.click(screen.getByTestId('meal-prep-options'));
    fireEvent.click(screen.getByRole('button', { name: 'food.createMeal.title' }));
  };
  openEditor();
  expect(screen.getByRole('dialog', { name: 'Meal editor' })).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Cancel recipe' }));
  expect(mockReloadMeals).not.toHaveBeenCalled();

  openEditor();
  mockReloadMeals.mockImplementationOnce(async () => {
    mockMeals = [...mockMeals, { ...mockRecipe, id: 'new-recipe', name: 'Toast' }];
  });
  fireEvent.click(screen.getByRole('button', { name: 'Save recipe' }));
  expect(screen.queryByRole('dialog', { name: 'Meal editor' })).toBeNull();
  expect(mockReloadMeals).toHaveBeenCalledTimes(1);

  fireEvent.click(await screen.findByRole('button', { name: 'meals.prep.planCook' }));
  fireEvent.click(screen.getByTestId('meal-prep-choose-recipe'));
  expect(screen.getByRole('button', { name: /Toast/ })).toBeTruthy();
});

it.each([false, true])(
  'updates allocated budgets without remounting the overview (plated: %s)',
  async (plated) => {
    mockPlated = plated;
    try {
      const targets = { calories: 2781, protein: 160, carbs: 306, fat: 102, fiber: 39 };
      mockPreviewBudgets.mockResolvedValueOnce({ targets, allocations: {}, unallocated: targets });
      render(<MealPrepModal onClose={jest.fn()} />);
      fireEvent.click(screen.getByTestId('meal-prep-options'));
      fireEvent.click(screen.getByRole('button', { name: 'meals.prep.mealBudgets' }));

      const summary = screen.getByTestId('meal-budget-summary');
      const macros = within(summary).getByTestId('meal-prep-macros');
      await within(summary).findByText('0 kcal');
      const split = screen.getByRole('button', { name: 'meals.prep.splitEvenly' });
      fireEvent.click(split);
      expect(within(summary).getByText('2781 kcal')).toBeTruthy();
      expect(within(macros).getByText('160 g')).toBeTruthy();
      expect(within(summary).getByText('100% allocated')).toBeTruthy();

      const decrement = screen.getByRole('button', { name: /^decrease .*breakfast$/ });
      const increment = screen.getByRole('button', { name: /^increase .*breakfast$/ });
      fireEvent.click(decrement);
      expect(within(summary).getByText('2642 kcal')).toBeTruthy();
      expect(within(macros).getByText('152 g')).toBeTruthy();
      expect(within(summary).getByText('95% allocated')).toBeTruthy();
      fireEvent.click(increment);
      fireEvent.click(increment);
      expect(screen.getByText('meals.prep.budgetOver')).toBeTruthy();
      expect(within(macros).getAllByText('—')).toHaveLength(4);
      fireEvent.click(decrement);
      expect(screen.queryByText('meals.prep.budgetOver')).toBeNull();
      expect(within(summary).getByText('2781 kcal')).toBeTruthy();

      expect(screen.getByTestId('meal-budget-summary')).toBe(summary);
      expect(within(summary).getByTestId('meal-prep-macros')).toBe(macros);
      expect(mockPreviewBudgets).toHaveBeenCalledTimes(1);
      expect(mockPreviewBudgets).toHaveBeenCalledWith({
        date: expect.any(String),
        shares: {},
      });
    } finally {
      mockPlated = false;
    }
  }
);

it('uses steppers and the weighed cooked weight toggle in BatchForm and CookForm', async () => {
  await act(async () => {
    render(<MealPrepModal initialTab="batches" onClose={jest.fn()} />);
  });

  fireEvent.click(screen.getByRole('button', { name: 'meals.prep.trackBatch' }));
  expect(screen.getByRole('textbox', { name: 'meals.prep.recipeMultiplier' })).not.toBeNull();
  expect(screen.getByRole('textbox', { name: 'meals.prep.servingsMade' })).not.toBeNull();
  expect(screen.getByText('meals.prep.recipeMultiplierHelp')).not.toBeNull();

  fireEvent.click(screen.getByTestId('meal-prep-choose-recipe'));
  fireEvent.click(screen.getByRole('button', { name: /Rice bowl/ }));
  expect(await screen.findByRole('textbox', { name: 'meals.prep.cookedGrams' })).not.toBeNull();
  expect(screen.queryByRole('switch', { name: /meals\.prep\.weighedToggle/ })).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Back from meals.prep.trackBatch' }));

  fireEvent.click(screen.getByRole('tab', { name: 'meals.prep.tabCooks' }));
  fireEvent.click(screen.getByRole('button', { name: 'meals.prep.planCook' }));
  expect(screen.getByRole('textbox', { name: 'meals.prep.recipeMultiplier' })).not.toBeNull();
  expect(screen.getByRole('textbox', { name: 'meals.prep.expectedYield' })).not.toBeNull();
  expect(screen.getByText('meals.prep.recipeMultiplierHelp')).not.toBeNull();
});

it('saves the cooked weight only once it has been edited, like the meal creator', async () => {
  await act(async () => {
    render(<MealPrepModal initialTab="batches" onClose={jest.fn()} />);
  });

  const openBatchForm = async () => {
    fireEvent.click(screen.getByRole('button', { name: 'meals.prep.trackBatch' }));
    fireEvent.click(screen.getByTestId('meal-prep-choose-recipe'));
    fireEvent.click(screen.getByRole('button', { name: /Rice bowl/ }));
    return (await screen.findByRole('textbox', {
      name: 'meals.prep.cookedGrams',
    })) as HTMLInputElement;
  };

  expect((await openBatchForm()).value).toBe('400');
  fireEvent.click(screen.getByRole('button', { name: 'meals.prep.saveBatch' }));
  await waitFor(() => expect(mockCreateBatch).toHaveBeenCalledTimes(1));
  expect(mockCreateBatch.mock.calls[0][0]).toEqual(
    expect.objectContaining({ cookedGrams: undefined })
  );

  const gramsInput = await openBatchForm();
  fireEvent.change(gramsInput, { target: { value: '350' } });
  fireEvent.click(screen.getByRole('button', { name: 'meals.prep.saveBatch' }));
  await waitFor(() => expect(mockCreateBatch).toHaveBeenCalledTimes(2));
  expect(mockCreateBatch.mock.calls[1][0]).toEqual(expect.objectContaining({ cookedGrams: 350 }));
});

it('switches across the four tabs with batch sections and per-tab footer CTAs', async () => {
  const close = jest.fn();
  await act(async () => render(<MealPrepModal onClose={close} />));

  expect(
    screen.getByRole('tab', { name: 'meals.prep.tabPlan' }).getAttribute('aria-selected')
  ).toBe('true');
  expect(screen.getByRole('button', { name: 'meals.prep.addToPlan' })).not.toBeNull();
  expect(screen.queryAllByRole('radio')).toHaveLength(0);

  fireEvent.click(screen.getByRole('tab', { name: 'meals.prep.tabBatches' }));
  expect(screen.getByText('meals.prep.batches')).not.toBeNull();
  expect(screen.queryByText('meals.prep.history')).toBeNull();
  expect(screen.getByTestId('batch-batch-1')).not.toBeNull();
  expect(screen.getByRole('button', { name: 'meals.prep.trackBatch' })).not.toBeNull();

  fireEvent.click(screen.getByRole('tab', { name: 'meals.prep.tabCooks' }));
  expect(screen.queryAllByRole('radio')).toHaveLength(0);
  expect(screen.getByRole('button', { name: 'meals.prep.planCook' })).not.toBeNull();

  await act(async () =>
    fireEvent.click(screen.getByRole('tab', { name: 'meals.prep.tabShopping' }))
  );
  expect(screen.queryAllByRole('radio')).toHaveLength(0);
  expect(screen.getByRole('button', { name: 'meals.prep.addItem' })).not.toBeNull();

  expect(close).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Back from meals.prep.planningTitle' }));
  expect(close).toHaveBeenCalledTimes(1);
});

it('shows active and finished batches together and actions only on active batches', async () => {
  mockList.mockResolvedValue({
    batches: [batch, { ...batch, id: 'batch-finished', name: 'Finished rice bowl', closed: true }],
    cookPlans: [],
    reservations: [reservation],
    budgets: [],
  });

  await act(async () => render(<MealPrepModal initialTab="batches" onClose={jest.fn()} />));

  expect(screen.getByText('meals.prep.batches')).not.toBeNull();
  expect(screen.getByText('meals.prep.history')).not.toBeNull();
  expect(screen.getByTestId('batch-batch-1')).not.toBeNull();
  expect(screen.getByTestId('batch-batch-finished')).not.toBeNull();
  expect(screen.getByTestId('batch-batch-1-menu')).not.toBeNull();
  expect(screen.queryByTestId('batch-batch-finished-menu')).toBeNull();
  expect(screen.getAllByRole('button', { name: 'meals.prep.logPortion' })).toHaveLength(1);
});

it('opens edit and skip options from a planned meal card menu', async () => {
  await act(async () =>
    render(
      <MealPrepModal initialTab="plan" initialDate={new Date(2026, 11, 19)} onClose={jest.fn()} />
    )
  );

  expect(screen.getByTestId('plan-plan-1')).not.toBeNull();
  fireEvent.click(screen.getByTestId('plan-plan-1-menu'));
  expect(screen.getByRole('button', { name: 'meals.prep.editReservation' })).not.toBeNull();
  expect(screen.getByRole('button', { name: 'meals.prep.skipMeal' })).not.toBeNull();

  fireEvent.click(screen.getByRole('button', { name: 'meals.prep.editReservation' }));
  expect(screen.getByRole('heading', { name: 'meals.prep.editReservation' })).not.toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Back from meals.prep.editReservation' }));

  fireEvent.click(screen.getByTestId('plan-plan-1-menu'));
  fireEvent.click(screen.getByRole('button', { name: 'meals.prep.skipMeal' }));
  expect(screen.getByRole('dialog', { name: 'meals.prep.skipMeal' })).not.toBeNull();
  expect(mockSkipReservation).not.toHaveBeenCalled();
});

it('logs a measured portion in grams, clamps max weight, notifies diary, and offers undo', async () => {
  const logged = jest.fn();
  await act(async () => {
    render(<MealPrepModal initialTab="batches" onClose={jest.fn()} onDiaryChanged={logged} />);
  });

  fireEvent.click(screen.getByRole('button', { name: 'meals.prep.logPortion' }));
  fireEvent.click(screen.getByRole('radio', { name: 'meals.prep.grams' }));
  const gramsInput = screen.getByRole('textbox', { name: 'meals.prep.amountGrams' });
  fireEvent.change(gramsInput, { target: { value: '1700' } });
  expect((gramsInput as HTMLInputElement).value).toBe('1600');
  expect(mockLogPortion).not.toHaveBeenCalled();

  fireEvent.change(gramsInput, { target: { value: '300' } });
  fireEvent.click(screen.getAllByRole('button', { name: 'meals.prep.logPortion' }).at(-1)!);
  await waitFor(() => {
    expect(mockLogPortion).toHaveBeenCalledTimes(1);
    expect(mockLogPortion).toHaveBeenLastCalledWith(
      expect.objectContaining({
        batchId: 'batch-1',
        quantity: 0.75,
        unit: 'servings',
      })
    );
    expect(logged).toHaveBeenCalledTimes(1);
    expect(mockUndo).toHaveBeenCalledTimes(1);
  });
}, 20000);

it('reserves multiple dates via addToPlan and opens ExternalMealPlanModal for buildWithAi', async () => {
  render(
    <MealPrepModal onClose={jest.fn()} initialTab="plan" initialDate={new Date(2026, 11, 19)} />
  );
  await screen.findByText('Planned rice bowl');

  fireEvent.click(screen.getByRole('button', { name: 'meals.prep.addToPlan' }));
  fireEvent.click(screen.getByRole('button', { name: 'meals.prep.planMeal' }));
  fireEvent.click(screen.getAllByRole('checkbox')[0]);
  fireEvent.click(screen.getByRole('button', { name: 'meals.prep.reserveMeals' }));
  await waitFor(() =>
    expect(mockSaveReservations).toHaveBeenCalledWith([
      expect.objectContaining({ batchId: 'batch-1', date: '2026-12-19', servings: 1 }),
      expect.objectContaining({ batchId: 'batch-1', date: '2026-12-20', servings: 1 }),
    ])
  );
  expect(mockLogReservation).not.toHaveBeenCalled();
  expect(mockLogPortion).not.toHaveBeenCalled();

  fireEvent.click(screen.getByRole('button', { name: 'meals.prep.addToPlan' }));
  fireEvent.click(screen.getByRole('button', { name: 'meals.prep.buildWithAi' }));
  expect(screen.getByTestId('meal-plan-import')).not.toBeNull();
});

it('pauses planning without modifying saved meals and resumes from header options', async () => {
  mockList.mockResolvedValue({
    batches: [batch],
    cookPlans: [],
    reservations: [reservation],
    budgets: [],
    planningEnabled: false,
  });
  render(
    <MealPrepModal onClose={jest.fn()} initialTab="plan" initialDate={new Date(2026, 11, 19)} />
  );
  await screen.findByText('meals.prep.pausedPlanning');
  expect(
    (screen.getByRole('button', { name: 'meals.prep.addToPlan' }) as HTMLButtonElement).disabled
  ).toBe(true);
  expect(screen.getByText('Planned rice bowl')).not.toBeNull();

  fireEvent.click(screen.getByTestId('meal-prep-options'));
  expect(screen.getByRole('button', { name: 'meals.prep.mealBudgets' })).not.toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'meals.prep.resumePlanning' }));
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
  await screen.findByText('meals.prep.shoppingChanged');
  expect(screen.getByText('600 meals.prep.shoppingUnits.g · Rice bowl')).not.toBeNull();
  fireEvent.click(screen.getByRole('checkbox', { name: 'Rice · 600 meals.prep.shoppingUnits.g' }));
  await waitFor(() =>
    expect(mockSaveShoppingItem).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'food-1', quantity: 600, checked: true })
    )
  );
  expect(mockLogPortion).not.toHaveBeenCalled();
  expect(mockLogReservation).not.toHaveBeenCalled();
}, 15000);

const shoppingItems = [
  {
    id: 'food-1',
    name: 'Rice',
    quantity: 600,
    unit: 'g',
    checked: false,
    manual: false,
    sources: [],
    changed: false,
  },
  {
    id: 'food-2',
    name: 'Eggs',
    quantity: 12,
    unit: 'pcs',
    checked: false,
    manual: true,
    sources: [],
    changed: false,
  },
  {
    id: 'food-3',
    name: 'Salt',
    quantity: 1,
    unit: 'pack',
    checked: true,
    manual: true,
    sources: [],
    changed: false,
  },
];

it('shares the items still to get as text from the To get menu', async () => {
  mockShoppingList.mockResolvedValue(shoppingItems);
  await act(async () => {
    render(<MealPrepModal onClose={jest.fn()} initialTab="shopping" />);
  });
  await screen.findByText('Rice');

  fireEvent.click(screen.getByTestId('shopping-list-menu'));
  fireEvent.click(screen.getByRole('button', { name: 'meals.prep.shareShoppingList' }));

  await waitFor(() => expect(mockShareText).toHaveBeenCalledTimes(1));
  expect(mockShareText).toHaveBeenCalledWith(
    'meals.prep.shoppingList\n\n• Rice (600 meals.prep.shoppingUnits.g)\n• Eggs (12 meals.prep.shoppingUnits.pcs)'
  );
  expect(screen.queryByRole('dialog', { name: 'meals.prep.shoppingList' })).toBeNull();
  expect(mockHandleError).not.toHaveBeenCalled();
});

it('reports a failed share without leaving the shopping tab', async () => {
  const failure = new Error('share unavailable');
  mockShoppingList.mockResolvedValue(shoppingItems);
  mockShareText.mockRejectedValueOnce(failure);
  await act(async () => {
    render(<MealPrepModal onClose={jest.fn()} initialTab="shopping" />);
  });
  await screen.findByText('Rice');

  fireEvent.click(screen.getByTestId('shopping-list-menu'));
  fireEvent.click(screen.getByRole('button', { name: 'meals.prep.shareShoppingList' }));

  await waitFor(() =>
    expect(mockHandleError).toHaveBeenCalledWith(failure, 'mealPrep.shareShoppingList')
  );
  expect(screen.getByText('Rice')).toBeTruthy();
});

it('picks shopping item unit from chips without a free-text unit input', async () => {
  await act(async () => {
    render(<MealPrepModal onClose={jest.fn()} initialTab="shopping" />);
  });

  fireEvent.click(screen.getByRole('button', { name: 'meals.prep.addItem' }));
  expect(screen.queryByRole('textbox', { name: 'meals.prep.itemUnit' })).toBeNull();
  expect(screen.getByRole('radiogroup', { name: 'meals.prep.itemUnit' })).toBeTruthy();

  fireEvent.change(screen.getByRole('textbox', { name: 'meals.prep.itemName' }), {
    target: { value: 'Avocado' },
  });
  fireEvent.click(screen.getByTestId('shopping-unit-pcs'));
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: 'meals.prep.saveItem' }));
  });

  expect(mockSaveShoppingItem).toHaveBeenCalledWith({
    name: 'Avocado',
    unit: 'pcs',
    quantity: 1,
  });
});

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
      <MealPrepModal onClose={jest.fn()} initialTab="plan" initialDate={new Date(2026, 11, 20)} />
    );
  });
  fireEvent.click(screen.getByRole('button', { name: 'meals.prep.addToPlan' }));
  await act(async () =>
    fireEvent.click(screen.getByRole('button', { name: 'meals.prep.suggestMeal' }))
  );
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
  fireEvent.click(screen.getByRole('button', { name: 'meals.prep.suggestionSwap' }));
  expect(screen.getByText('Favorite bowl')).not.toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'meals.prep.suggestionPin' }));
  expect(
    (screen.getByRole('button', { name: 'meals.prep.suggestionSwap' }) as HTMLButtonElement)
      .disabled
  ).toBe(true);
  fireEvent.click(screen.getByRole('button', { name: 'meals.prep.suggestionReview' }));
  expect(mockSaveSuggested).not.toHaveBeenCalled();
  await act(async () =>
    fireEvent.click(screen.getByRole('button', { name: 'meals.prep.suggestionSave' }))
  );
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
  expect(screen.getByText('meals.prep.suggestionOccupied')).not.toBeNull();
  expect(mockSuggest).not.toHaveBeenCalled();
  expect(mockSaveSuggested).not.toHaveBeenCalled();
  mockSuggest.mockResolvedValue([candidate]);
  mockSaveSuggested.mockRejectedValueOnce(
    Object.assign(new Error('occupied'), { name: 'MealPrepSlotOccupiedError' })
  );
  await act(async () => fireEvent.click(screen.getByRole('radio', { name: 'food.meals.dinner' })));
  fireEvent.click(screen.getByRole('button', { name: 'meals.prep.suggestionReview' }));
  await act(async () =>
    fireEvent.click(screen.getByRole('button', { name: 'meals.prep.suggestionSave' }))
  );
  expect(screen.getByRole('alert').textContent).toContain('meals.prep.suggestionOccupied');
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
  await act(async () =>
    fireEvent.click(screen.getByRole('button', { name: 'meals.prep.suggestionAi' }))
  );
  expect(screen.getByText('Draft bowl')).not.toBeNull();
  expect(
    (screen.getByRole('button', { name: 'meals.prep.suggestionSave' }) as HTMLButtonElement)
      .disabled
  ).toBe(true);
  expect(mockSaveDraft).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'meals.prep.suggestionMatchIngredient' }));
  await act(async () =>
    fireEvent.click(screen.getByRole('button', { name: 'meals.prep.suggestionMatchFind' }))
  );
  await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Cooked chickpeas' })));
  expect(mockResolveDraft).toHaveBeenCalledWith(draft, 0, 'chickpeas');
  expect(mockSaveDraft).not.toHaveBeenCalled();
  await act(async () =>
    fireEvent.click(screen.getByRole('button', { name: 'meals.prep.suggestionSave' }))
  );
  expect(mockSaveDraft).toHaveBeenCalledWith(reviewed, 1);
  expect(mockLogPortion).not.toHaveBeenCalled();
}, 20000);

it('renders PortionForm log fields in canonical order: amount, meal type, date, time', async () => {
  let container!: HTMLElement;
  await act(async () => {
    ({ container } = render(<MealPrepModal initialTab="batches" onClose={jest.fn()} />));
  });

  fireEvent.click(screen.getByRole('button', { name: 'meals.prep.logPortion' }));

  const text = container.textContent ?? '';
  const amountPos = text.indexOf('meals.prep.amountServings');
  const mealTypePos = text.indexOf('meals.prep.mealSlot');
  const datePos = text.indexOf('meals.prep.eatenOn');
  const timePos = text.indexOf('food.foodDetails.time');

  expect(amountPos).toBeGreaterThanOrEqual(0);
  expect(mealTypePos).toBeGreaterThan(amountPos);
  expect(datePos).toBeGreaterThan(mealTypePos);
  expect(timePos).toBeGreaterThan(datePos);
});
