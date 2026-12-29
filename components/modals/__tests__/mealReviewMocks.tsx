import { darkTheme as mockDarkTheme } from '@/theme';

export const mockGetLiveFoodsByIds = jest.fn();
jest.mock('@/database/services/FoodService', () => ({
  FoodService: { getLiveFoodsByIds: (...args: unknown[]) => mockGetLiveFoodsByIds(...args) },
}));
jest.mock('@/services/pickedFoodIngredient', () => ({
  ingredientFromPickedFood: jest.fn(),
  REFUSED_PICKS: {
    perServing: 'food.estimateReview.perServing',
    noNutrition: 'food.estimateReview.noNutrition',
    mealUnusable: 'food.estimateReview.mealUnusable',
  },
}));
export const mockRemember = jest.fn();
jest.mock('@/database/services/FoodAliasService', () => ({
  FoodAliasService: { remember: (...args: unknown[]) => mockRemember(...args) },
}));
export const mockShowSnackbar = jest.fn();
jest.mock('@/context/SnackbarContext', () => ({
  useSnackbar: () => ({ showSnackbar: mockShowSnackbar }),
}));
jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));
jest.mock('@/database/queryByIds', () => ({
  fetchByIds: jest.fn(async () => []),
  fetchMapByIds: jest.fn(async () => new Map()),
}));
jest.mock('@/hooks/useFoodMass', () => ({
  useFoodMass: () => ({
    formatMass: (grams: number) => `${grams}g`,
    toDisplay: (grams: number) => grams,
    fromDisplay: (value: number) => value,
    unitLabel: 'g',
    fractionDigits: 0,
  }),
}));
jest.mock('@/hooks/useEnergyUnit', () => ({
  useEnergyUnit: () => ({ formatEnergyWithUnit: (kcal: number) => `${kcal} kcal` }),
}));
jest.mock('@/components/modals/DraftIngredientDetailsModal', () => ({
  DraftIngredientDetailsModal: (props: {
    initial: { name: string; grams: number; sourceLabel: string };
    searchQuery?: string;
    onApply: (draft: unknown) => void;
    onClose: () => void;
    onRemove?: () => void;
    onReplace: (draft: unknown, pick: unknown) => Promise<unknown>;
    onReplaceMeal?: (draft: unknown, meal: unknown) => Promise<unknown>;
  }) => (
    <div data-testid="details-modal">
      <span>
        details:{props.initial.name}|{props.initial.grams}|{props.initial.sourceLabel}
      </span>
      <span>query:{props.searchQuery}</span>
      <button onClick={() => props.onApply({ ...props.initial })}>apply-same</button>
      <button onClick={() => props.onApply({ ...props.initial, grams: props.initial.grams + 10 })}>
        apply-more
      </button>
      <button
        onClick={async () => {
          const next = await props.onReplace(props.initial, {
            id: 'p1',
            name: 'Picked',
            source: 'local',
          });
          mockLastReplacedDraft = next;
          if (next) {
            props.onApply(next);
          }
        }}
      >
        apply-replace
      </button>
      {props.onReplaceMeal ? (
        <button
          onClick={async () => {
            const next = await props.onReplaceMeal?.(props.initial, {
              id: 'm9',
              name: 'Pizza night',
            });
            if (next) {
              props.onApply(next);
            }
          }}
        >
          apply-replace-meal
        </button>
      ) : (
        <span>no-meals</span>
      )}
      {props.onRemove ? (
        <button onClick={props.onRemove}>remove-row</button>
      ) : (
        <span>last-row</span>
      )}
      <button onClick={props.onClose}>close-details</button>
    </div>
  ),
}));
jest.mock('@/components/nutrition/IngredientReviewCard', () => ({
  IngredientReviewCard: ({
    title,
    trailing,
    children,
  }: {
    title?: string;
    trailing?: React.ReactNode;
    children: React.ReactNode;
  }) => (
    <section>
      {title ? <h3>{title}</h3> : null}
      {trailing}
      {children}
    </section>
  ),
}));
jest.mock('platework/src/components/ChevronIndicator', () => ({ ChevronIndicator: () => null }));
jest.mock('@/components/modals/FoodSearchModal', () => ({
  FoodSearchModal: ({
    initialQuery,
    onFoodPicked,
    onMealPicked,
  }: {
    initialQuery: string;
    onFoodPicked: (food: unknown) => void;
    onMealPicked?: (meal: unknown) => void;
  }) => (
    <div>
      <span>search:{initialQuery}</span>
      <button onClick={() => onFoodPicked({ id: 'p1', name: 'Picked', source: 'local' })}>
        pick
      </button>
      {onMealPicked ? (
        <button onClick={() => onMealPicked({ id: 'm9', name: 'Pizza night' })}>pickMeal</button>
      ) : (
        <span>no-meals</span>
      )}
    </div>
  ),
}));
export let mockLastReplacedDraft: unknown = null;
export const mockSavedRow = jest.fn();
jest.mock('@/services/savedItemMatch', () => ({
  savedRow: (...args: unknown[]) => mockSavedRow(...args),
}));
jest.mock('platework/src/components/TextButton', () => ({
  TextButton: ({
    label,
    onPress,
    disabled,
  }: {
    label: string;
    onPress: () => void;
    disabled?: boolean;
  }) => (
    <button disabled={disabled} onClick={onPress}>
      {label}
    </button>
  ),
}));
jest.mock('@/lang/lang', () => ({ __esModule: true, default: { t: (key: string) => key } }));
jest.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, values?: { first: string; second: string }) =>
      key === 'common.joinDot' && values ? `${values.first} · ${values.second}` : key,
    i18n: { resolvedLanguage: 'en-US', language: 'en-US' },
  }),
}));
// Load the theme during suite setup, not during the first test's timed render.
jest.mock('@/hooks/useTheme', () => ({ useTheme: () => mockDarkTheme }));
jest.mock('@/hooks/useSettings', () => ({
  useSettings: () => ({ intuitiveEatingMode: false }),
}));
jest.mock('@/utils/flushLoadingPaint', () => ({
  flushLoadingPaint: jest.fn(() => Promise.resolve()),
}));
jest.mock('@/components/ai/AiOutputNotice', () => ({ AiOutputNotice: () => null }));
jest.mock('@/components/cards/FoodNutritionSectionCard', () => ({
  FoodNutritionSectionCard: ({
    food,
    ingredients,
    onEditPress,
  }: {
    food: { name: string; category: string; calories: number };
    ingredients?: unknown[];
    onEditPress?: () => void;
  }) => (
    <div>
      <span>{food.name}</span>
      <span>{food.category}</span>
      <span data-testid="card-kcal">{Math.round(food.calories)}</span>
      <span>{ingredients ? ingredients.length : 'none'}</span>
      {onEditPress ? <button onClick={onEditPress}>edit-food</button> : null}
    </div>
  ),
}));
jest.mock('@/components/modals/DiscardChangesModal', () => ({
  DiscardChangesModal: ({ visible, onConfirm }: { visible: boolean; onConfirm: () => void }) =>
    visible ? <button onClick={onConfirm}>confirm-discard</button> : null,
}));
jest.mock('@/components/modals/FullScreenModal', () => ({
  FullScreenModal: ({
    visible,
    title,
    onClose,
    children,
    footer,
  }: {
    visible: boolean;
    title: string;
    onClose: () => void;
    children: React.ReactNode;
    footer: React.ReactNode;
  }) =>
    visible ? (
      <div>
        <button onClick={onClose}>close-modal</button>
        <h2>{title}</h2>
        {children}
        {footer}
      </div>
    ) : null,
}));
jest.mock('platework/src/components/Button', () => ({
  Button: ({
    label,
    onPress,
    disabled,
  }: {
    label: string;
    onPress: () => void;
    disabled?: boolean;
  }) => (
    <button disabled={disabled} onClick={onPress}>
      {label}
    </button>
  ),
}));
jest.mock('@/components/nutrition/FoodAmountInput', () => ({
  FoodAmountInput: ({
    value,
    onChange,
    allowVolume,
    foodGramsPerMl,
  }: {
    value: import('@/utils/foodAmountEntry').FoodAmountValue;
    onChange: (next: import('@/utils/foodAmountEntry').FoodAmountValue) => void;
    allowVolume?: boolean;
    foodGramsPerMl?: number | null;
  }) => (
    <div data-testid="food-amount-input" data-allow-volume={String(Boolean(allowVolume))}>
      <span data-testid="serving-size">{value.amount}</span>
      <span data-testid="food-amount-unit">{value.enteredUnit ?? 'mass'}</span>
      <span data-testid="food-amount-entered">{value.enteredAmount ?? ''}</span>
      <span data-testid="food-amount-density">{value.gramsPerMl ?? ''}</span>
      <span data-testid="food-amount-food-density">{foodGramsPerMl ?? ''}</span>
      <button
        type="button"
        onClick={() =>
          onChange({
            amount: 200,
            enteredUnit: 'cup',
            enteredAmount: 1,
            gramsPerMl: 0.8,
          })
        }
      >
        set-volume-cup
      </button>
      <button type="button" onClick={() => onChange({ amount: 0 })}>
        set-mass-0
      </button>
      <button type="button" onClick={() => onChange({ amount: 150 })}>
        set-mass-150
      </button>
    </div>
  ),
}));
jest.mock('platework/src/components/ScrollableChipRow', () => ({
  ScrollableChipRow: () => null,
}));
jest.mock('@/components/modals/DatePickerInput', () => ({
  DatePickerInput: () => <div data-testid="date-picker-input" />,
}));
jest.mock('@/components/modals/DatePickerModal', () => ({
  DatePickerModal: () => null,
}));
jest.mock('@/components/modals/TimePickerInput', () => ({
  TimePickerInput: () => null,
}));
jest.mock('@/components/modals/TimePickerModal', () => ({
  TimePickerModal: () => null,
}));

export const rice = {
  name: 'Rice',
  kcal: 120,
  protein: 3,
  carbs: 26,
  fat: 0,
  grams: 92,
  foodId: 'f1',
};
export const oats = {
  name: 'Oats',
  kcal: 60,
  protein: 3,
  carbs: 5,
  fat: 3,
  grams: 40,
  foodId: 'f2',
};

export function resetMealReviewMocks() {
  jest.clearAllMocks();
  mockLastReplacedDraft = null;
  mockGetLiveFoodsByIds.mockReset();
  mockRemember.mockReset();
  mockRemember.mockResolvedValue(undefined);
  mockGetLiveFoodsByIds.mockImplementation(async (ids: string[]) => {
    const stored: Record<string, { name: string; isAiGenerated: boolean }> = {
      f1: { name: 'Arborio Rice', isAiGenerated: false },
      f2: { name: 'Saved Oats', isAiGenerated: true },
    };

    return new Map(ids.flatMap((id) => (stored[id] ? [[id, stored[id]] as const] : [])));
  });
}
