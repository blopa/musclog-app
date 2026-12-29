import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';

import { GeneratedMealModal } from '@/components/modals/GeneratedMealModal';
import type { MealGenerationSession } from '@/hooks/useGenerateMealFromAi';
import { ingredientFromPickedFood } from '@/services/pickedFoodIngredient';

const mockRemember = jest.fn();

jest.mock('lucide-react-native', () => ({ Check: () => null, RefreshCw: () => null }));
jest.mock('@/database/services/FoodService', () => ({
  FoodService: { getLiveFoodsByIds: jest.fn(async () => new Map()) },
}));
jest.mock('@/database/services/FoodAliasService', () => ({
  FoodAliasService: { remember: (...args: unknown[]) => mockRemember(...args) },
}));
jest.mock('@/services/pickedFoodIngredient', () => ({
  ingredientFromPickedFood: jest.fn(),
  REFUSED_PICKS: {
    perServing: 'food.estimateReview.perServing',
    noNutrition: 'food.estimateReview.noNutrition',
    mealUnusable: 'food.estimateReview.mealUnusable',
  },
}));
jest.mock('@/context/SnackbarContext', () => ({
  useSnackbar: () => ({ showSnackbar: jest.fn() }),
}));
jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));
jest.mock('@/hooks/useFoodMass', () => ({
  useFoodMass: () => ({ formatMass: (grams: number) => `${grams}g` }),
}));
jest.mock('@/hooks/useEnergyUnit', () => ({
  useEnergyUnit: () => ({ formatEnergyWithUnit: (kcal: number) => `${kcal} kcal` }),
}));
jest.mock('@/hooks/useSettings', () => ({
  useSettings: () => ({ intuitiveEatingMode: false }),
}));
jest.mock('@/hooks/useTheme', () => ({ useTheme: () => require('@/theme').darkTheme }));
const mockT = (key: string, values?: { first: string; second: string }) =>
  key === 'common.joinDot' && values ? `${values.first} · ${values.second}` : key;
const mockI18n = { resolvedLanguage: 'en-US', language: 'en-US' };
jest.mock('react-i18next', () => ({ useTranslation: () => ({ t: mockT, i18n: mockI18n }) }));
jest.mock('@/lang/lang', () => ({ __esModule: true, default: { t: (key: string) => key } }));
jest.mock('@/components/ai/AiOutputNotice', () => ({ AiOutputNotice: () => null }));
jest.mock('@/components/LoggyPose', () => ({ LoggyPose: () => null }));
jest.mock('@/components/ZoomableThumbnail', () => ({ ZoomableThumbnail: () => null }));
jest.mock('platework/src/components/GenericCard', () => ({
  GenericCard: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));
jest.mock('@/components/cards/FoodInfoCard', () => ({
  FoodInfoCard: ({ food }: { food: { calories: number } }) => (
    <span data-testid="card-kcal">{food.calories}</span>
  ),
}));
jest.mock('platework/src/components/TextInput', () => ({
  TextInput: ({ value, onChangeText }: { value: string; onChangeText: (v: string) => void }) => (
    <input aria-label="name" value={value} onChange={(e) => onChangeText(e.target.value)} />
  ),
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
jest.mock('platework/src/components/FormFooter', () => ({
  FormFooter: ({ label, onPress }: { label: string; onPress: () => void }) => (
    <button onClick={onPress}>{label}</button>
  ),
}));
jest.mock('platework/src/components/TextButton', () => ({
  TextButton: ({ label, onPress }: { label: string; onPress: () => void }) => (
    <button onClick={onPress}>{label}</button>
  ),
}));
jest.mock('platework/src/components/ChevronIndicator', () => ({ ChevronIndicator: () => null }));
jest.mock('@/components/nutrition/IngredientReviewCard', () => ({
  IngredientReviewCard: ({
    title,
    trailing,
    children,
  }: {
    title?: string;
    trailing?: ReactNode;
    children: ReactNode;
  }) => (
    <section>
      {title ? <h3>{title}</h3> : null}
      {trailing}
      {children}
    </section>
  ),
}));
jest.mock('platework/src/skin/SkinBox', () => ({
  SkinBox: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));
jest.mock('@/components/modals/DraftIngredientDetailsModal', () => ({
  DraftIngredientDetailsModal: (props: {
    initial: { name: string; grams: number; sourceLabel: string };
    searchQuery?: string;
    onApply: (draft: unknown) => void;
    onClose: () => void;
    onRemove?: () => void;
    onReplace: (draft: unknown, pick: unknown) => Promise<unknown>;
  }) => (
    <div data-testid="details-modal">
      <span>
        details:{props.initial.name}|{props.initial.grams}|{props.initial.sourceLabel}
      </span>
      <span>query:{props.searchQuery}</span>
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
          if (next) {
            props.onApply(next);
          }
        }}
      >
        apply-replace
      </button>
      {props.onRemove ? (
        <button onClick={props.onRemove}>remove-row</button>
      ) : (
        <span>last-row</span>
      )}
      <button onClick={props.onClose}>close-details</button>
    </div>
  ),
}));
jest.mock('@/components/modals/ConfirmationModal', () => ({
  ConfirmationModal: ({ visible, onConfirm }: { visible: boolean; onConfirm: () => void }) =>
    visible ? <button onClick={onConfirm}>confirm-discard</button> : null,
}));
jest.mock('@/components/modals/FullScreenModal', () => ({
  FullScreenModal: ({
    title,
    children,
    footer,
    onClose,
  }: {
    title: string;
    children: ReactNode;
    footer: ReactNode;
    onClose: () => void;
  }) => (
    <div>
      <h2>{title}</h2>
      <button onClick={onClose}>header-back</button>
      {children}
      {footer}
    </div>
  ),
}));

const rice = { name: 'Rice', kcal: 200, protein: 4, carbs: 44, fat: 1, grams: 150 };
const chicken = { name: 'Chicken', kcal: 165, protein: 31, carbs: 0, fat: 4, grams: 100 };

const session = (patch: Partial<MealGenerationSession> = {}): MealGenerationSession => ({
  request: { description: 'chicken and rice', tags: [], photos: [] },
  steps: null,
  review: {
    ingredients: [rice, chicken],
    name: 'Chicken and rice',
    suggestedName: 'Chicken and rice',
    edit: {},
  },
  ...patch,
});

const renderModal = (value: MealGenerationSession) => {
  const handlers = {
    onCancel: jest.fn(),
    onRegenerate: jest.fn(),
    onChange: jest.fn(),
    onSave: jest.fn(async () => true),
  };
  render(<GeneratedMealModal session={value} isSaving={false} {...handlers} />);

  return handlers;
};

describe('GeneratedMealModal', () => {
  beforeEach(() => jest.clearAllMocks());

  it('lists the steps the estimate has done while it runs, with a way out', () => {
    const { onCancel } = renderModal(
      session({
        review: null,
        steps: [{ key: 'food.aiProgress.reading' }, { key: 'food.aiProgress.reviewing' }],
      })
    );

    expect(screen.getByText('food.aiProgress.reading')).toBeTruthy();
    expect(screen.getByText('food.aiProgress.reviewing')).toBeTruthy();
    expect(screen.getByText('chicken and rice')).toBeTruthy();
    expect(screen.queryByText('meals.generateAI.save')).toBeNull();

    fireEvent.click(screen.getByText('common.cancel'));
    expect(onCancel).toHaveBeenCalled();
  });

  it('shows the estimate and saves the foods on screen', async () => {
    const { onSave, onRegenerate } = renderModal(session());

    expect(screen.getByText('Rice')).toBeTruthy();
    expect(screen.getByText('Chicken')).toBeTruthy();
    expect(screen.getByTestId('card-kcal').textContent).toBe('365');

    fireEvent.click(screen.getByText('meals.generateAI.regenerate'));
    expect(onRegenerate).toHaveBeenCalled();

    fireEvent.click(screen.getByText('meals.generateAI.save'));
    await waitFor(() => expect(onSave).toHaveBeenCalledWith([rice, chicken]));
  });

  it('credits the food table once when rows use its numbers', () => {
    renderModal(
      session({
        review: {
          ingredients: [
            { ...rice, tableFoodCode: 4501 },
            { ...chicken, tableFoodCode: 842 },
          ],
          name: 'Chicken and rice',
          suggestedName: 'Chicken and rice',
          edit: {},
        },
      })
    );

    expect(screen.getAllByText('foodSearch.credit.cnfTable')).toHaveLength(1);
    expect(screen.getByText(/· Grains, wheat flour, white, all purpose, bleached$/)).toBeTruthy();
  });

  it('gives no food table credit for ordinary rows or a row with a stored food', () => {
    renderModal(
      session({
        review: {
          ingredients: [rice, { ...chicken, foodId: 'p1', tableFoodCode: 842 }],
          name: 'Chicken and rice',
          suggestedName: 'Chicken and rice',
          edit: {},
        },
      })
    );

    expect(screen.queryByText('foodSearch.credit.cnfTable')).toBeNull();
  });

  it('opens the details of a food row with the ingredient name as the search', () => {
    renderModal(session());

    fireEvent.click(screen.getByTestId('meal-review-edit-0'));

    expect(screen.getByText(/^details:Rice\|150\|/)).toBeTruthy();
    expect(screen.getByText('query:Rice')).toBeTruthy();
  });

  it('offers no removal when a single food is left in the meal', () => {
    renderModal(
      session({ review: { ingredients: [rice], name: 'Rice', suggestedName: 'Rice', edit: {} } })
    );

    fireEvent.click(screen.getByTestId('meal-review-edit-0'));

    expect(screen.getByText('last-row')).toBeTruthy();
  });

  it('lets a food be replaced from its details and merges edit functionally', async () => {
    const eggs = { ...rice, foodId: 'p1' };
    jest.mocked(ingredientFromPickedFood).mockResolvedValue({ ok: true, value: { row: eggs } });
    const { onChange } = renderModal(
      session({
        review: {
          ingredients: [rice, chicken],
          name: 'Chicken and rice',
          suggestedName: 'Chicken and rice',
          edit: { portionGrams: 300 },
        },
      })
    );

    fireEvent.click(screen.getByTestId('meal-review-edit-0'));
    fireEvent.click(screen.getByText('apply-replace'));

    await waitFor(() => expect(onChange).toHaveBeenCalledWith(expect.any(Function)));
    const updater = onChange.mock.calls[0][0] as (current: {
      ingredients: (typeof rice)[];
      name: string;
      suggestedName: string;
      edit: Record<string, unknown>;
    }) => unknown;
    expect(
      updater({
        ingredients: [rice, chicken],
        name: 'Chicken and rice',
        suggestedName: 'Chicken and rice',
        edit: { changedRows: [1], portionGrams: 300 },
      })
    ).toEqual({
      edit: {
        ingredients: [
          expect.objectContaining({ foodId: 'p1', grams: 180 }),
          expect.objectContaining({ name: 'Chicken', grams: 120 }),
        ],
        changedRows: [0],
        portionGrams: undefined,
      },
    });
  });

  it('remembers a replaced food only once the meal is saved', async () => {
    const eggs = { ...rice, foodId: 'p1' };
    const { onSave } = renderModal(
      session({
        review: {
          ingredients: [rice, chicken],
          name: 'Chicken and rice',
          suggestedName: 'Chicken and rice',
          edit: { ingredients: [eggs, chicken], changedRows: [0] },
        },
      })
    );

    expect(mockRemember).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText('meals.generateAI.save'));

    await waitFor(() =>
      expect(mockRemember).toHaveBeenCalledWith([{ name: 'Rice', foodId: 'p1' }])
    );
    expect(onSave).toHaveBeenCalledWith([eggs, chicken]);
  });

  it('forgets nothing when the review closes without saving', () => {
    const { onCancel } = renderModal(
      session({
        review: {
          ingredients: [rice, chicken],
          name: 'Chicken and rice',
          suggestedName: 'Chicken and rice',
          edit: { ingredients: [{ ...rice, foodId: 'p1' }, chicken], changedRows: [0] },
        },
      })
    );

    fireEvent.click(screen.getByText('header-back'));

    expect(onCancel).not.toHaveBeenCalled();

    fireEvent.click(screen.getByText('confirm-discard'));
    expect(onCancel).toHaveBeenCalled();
    expect(mockRemember).not.toHaveBeenCalled();
  });

  it('closes straight away when nothing was changed', () => {
    const { onCancel } = renderModal(session());

    fireEvent.click(screen.getByText('header-back'));

    expect(onCancel).toHaveBeenCalled();
  });

  it('asks before discarding a renamed meal', () => {
    const { onCancel } = renderModal(
      session({
        review: {
          ingredients: [rice],
          name: 'My lunch',
          suggestedName: 'Rice',
          edit: {},
        },
      })
    );

    fireEvent.click(screen.getByText('common.cancel'));
    expect(onCancel).not.toHaveBeenCalled();

    fireEvent.click(screen.getByText('confirm-discard'));
    expect(onCancel).toHaveBeenCalled();
  });
});
