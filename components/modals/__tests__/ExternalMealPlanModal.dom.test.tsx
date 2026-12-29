import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import * as Clipboard from 'expo-clipboard';
import { useIsCramped } from 'platework/src/hooks/useIsCramped';

import { ExternalMealPlanModal } from '@/components/modals/ExternalMealPlanModal';
import type Food from '@/database/models/Food';
import type { UnifiedFoodResult } from '@/hooks/useUnifiedFoodSearch';
import {
  type ResolvedMealPlan,
  resolveMealPlanIngredients,
} from '@/services/mealPlanIngredientResolution';
import { saveExternalMealPlan } from '@/services/saveExternalMealPlan';
import { pickTextFile } from '@/utils/pickTextFile';

jest.mock('lucide-react-native', () => ({
  AlertCircle: () => null,
  ArrowLeftRight: () => null,
  ChevronRight: () => null,
  Edit3: () => null,
  Trash2: () => null,
  CalendarCheck: () => null,
  CalendarDays: () => null,
  CircleAlert: () => null,
  CircleCheck: () => null,
  CircleHelp: () => null,
  Utensils: () => null,
}));
jest.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string) => key,
    i18n: { language: 'en-US', resolvedLanguage: 'en-US' },
  }),
}));

jest.mock('@/lang/lang', () => ({ DEFAULT_LANG: 'en-US' }));
let mockPlated = false;
let mockIntuitive = false;
jest.mock('@/hooks/useTheme', () => ({
  useTheme: () => require('@/theme').resolveTheme('kinetic-scope', { isPlated: mockPlated }),
}));
jest.mock('platework/src/hooks/useDisplayFont', () => ({ useDisplayFont: () => undefined }));
jest.mock('platework/src/hooks/useIsCramped', () => ({ useIsCramped: jest.fn(() => false) }));
jest.mock('platework/src/components/IconBadge', () => ({ IconBadge: () => null }));
jest.mock('platework/src/skin/SkinReadout', () => ({
  SkinReadout: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
jest.mock('platework/src/skin/SkinSurface', () => ({
  SkinSurface: ({ children }: { children: React.ReactNode }) => (
    <div data-testid="review-plated">{children}</div>
  ),
  PlateSlot: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  plateReserveStyle: () => undefined,
}));
jest.mock('platework/src/skin/PlatedList', () => ({
  PlatedList: ({ children }: { children: React.ReactNode }) => (
    <div data-testid="review-plated">{children}</div>
  ),
}));
jest.mock('platework/src/skin/PlatedBandCard', () => ({
  PlatedBandCard: ({
    title,
    subtitle,
    leading,
    children,
  }: {
    title: string;
    subtitle: React.ReactNode;
    leading: React.ReactNode;
    children: React.ReactNode;
  }) => (
    <div data-testid="review-plated">
      <h3>{title}</h3>
      {subtitle}
      {leading}
      {children}
    </div>
  ),
}));
jest.mock('platework/src/components/GenericCard', () => ({
  GenericCard: ({ children }: { children: React.ReactNode }) => (
    <div data-testid="review-flat">{children}</div>
  ),
}));
jest.mock('@/hooks/useSettings', () => ({
  useSettings: () => ({ intuitiveEatingMode: mockIntuitive, includeFiberInCarbs: true }),
}));
jest.mock('@/hooks/useEnergyUnit', () => ({
  useEnergyUnit: () => ({
    energyUnit: 'kcal',
    formatEnergyWithUnit: (kcal: number) => `${kcal} kcal`,
    toDisplay: (v: number) => v,
    fromDisplay: (v: number) => v,
    unitLabel: 'kcal',
  }),
}));
jest.mock('@/hooks/useFoodMass', () => ({
  useFoodMass: () => ({
    toDisplay: (v: number) => v,
    gramsAfterEdit: (_old: number, value: number) => value,
    stepGrams: () => 5,
    unitLabel: 'g',
  }),
}));
jest.mock('platework/src/components/ChevronIndicator', () => ({ ChevronIndicator: () => null }));
jest.mock('platework/src/components/InfoCard', () => ({
  InfoCard: ({ label }: { label: string }) => <div>{label}</div>,
}));
jest.mock('@/components/cards/FoodNutritionSectionCard', () => ({
  FoodNutritionSectionCard: ({
    food,
    canEdit,
    onEditPress,
    servingSize,
    caloriesTooLowWarning,
  }: {
    food: { name: string; category: string; calories: number };
    canEdit: boolean;
    onEditPress?: () => void;
    servingSize: number;
    caloriesTooLowWarning?: { inferredCalories: number; onAccept: () => void };
  }) => (
    <div data-testid="details-card">
      <span>{food.name}</span>
      <span>{food.category}</span>
      <span data-testid="details-kcal">{Math.round(food.calories)}</span>
      <span data-testid="details-grams">{servingSize}</span>
      {canEdit && onEditPress ? <button aria-label="common.edit" onClick={onEditPress} /> : null}
      {caloriesTooLowWarning ? (
        <button
          data-testid="details-accept-calories"
          onClick={caloriesTooLowWarning.onAccept}
        >{`Update to ${caloriesTooLowWarning.inferredCalories}`}</button>
      ) : null}
    </div>
  ),
}));
jest.mock('@/components/nutrition/FoodAmountInput', () => ({
  FoodAmountInput: ({
    value,
    onChange,
  }: {
    value: import('@/utils/foodAmountEntry').FoodAmountValue;
    onChange: (value: import('@/utils/foodAmountEntry').FoodAmountValue) => void;
  }) => (
    <div>
      <input
        aria-label="food.foodDetails.portionSize"
        type="number"
        value={value.amount}
        onChange={(e) => onChange({ amount: Number(e.target.value) })}
      />
      <span data-testid="amount-unit">{value.enteredUnit ?? 'mass'}</span>
      <span data-testid="amount-entered">{value.enteredAmount ?? ''}</span>
      <span data-testid="amount-density">{value.gramsPerMl ?? ''}</span>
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
    </div>
  ),
}));
jest.mock('@/database/services/FoodService', () => ({
  FoodService: { getLiveFoodsByIds: jest.fn(async () => new Map()) },
}));
jest.mock('@/hooks/useFoodImageField', () => ({ useFoodImageField: jest.fn() }));
jest.mock('@/utils/file', () => ({ deleteFoodImage: jest.fn() }));
jest.mock('@/components/modals/useBarcodeCameraModal', () => ({
  useBarcodeCameraModal: () => ({ openScanner: jest.fn(), scanner: null }),
}));
jest.mock('@/components/nutrition/NamesYouUse', () => ({ NamesYouUse: () => null }));
jest.mock('@/components/modals/DiscardChangesModal', () => ({ DiscardChangesModal: () => null }));
jest.mock('@/hooks/useNestedModalGuard', () => ({
  NestedModalScope: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  useCloseAfterNestedModals: (onClose: () => void) => ({ closeAfterNested: onClose }),
}));
jest.mock('@/components/nutrition/FoodIdentityFields', () => ({
  FoodNameField: ({
    form,
    setField,
  }: {
    form: { foodName: string };
    setField: (key: string, value: string) => void;
  }) => (
    <input
      aria-label="food.newCustomFood.foodName"
      value={form.foodName}
      onChange={(e) => setField('foodName', e.target.value)}
    />
  ),
}));
jest.mock('@/components/nutrition/FoodNutritionFields', () => ({
  FoodNutritionFields: ({
    form,
    setField,
  }: {
    form: { calories: string };
    setField: (key: string, value: string) => void;
  }) => (
    <input
      aria-label="food.newCustomFood.calories"
      value={form.calories}
      onChange={(e) => setField('calories', e.target.value)}
    />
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
    onChangeText: (value: string) => void;
  }) => <input aria-label={label} value={value} onChange={(e) => onChangeText(e.target.value)} />,
}));
const mockShowSnackbar = jest.fn();
jest.mock('@/context/SnackbarContext', () => ({
  useSnackbar: () => ({ showSnackbar: mockShowSnackbar }),
}));
jest.mock('@/hooks/useCopyText', () => ({ useCopyText: () => jest.fn() }));
jest.mock('@/hooks/useNativeShareText', () => ({
  useNativeShareText: () => ({ shareText: jest.fn() }),
}));
jest.mock('expo-clipboard', () => ({
  getStringAsync: jest.fn(() => Promise.resolve('')),
  setStringAsync: jest.fn(),
}));
jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));
jest.mock('@/utils/pickTextFile', () => ({ pickTextFile: jest.fn() }));
jest.mock('@/services/mealPlanIngredientResolution', () => ({
  resolveMealPlanIngredients: jest.fn(),
}));
jest.mock('@/services/saveExternalMealPlan', () => ({
  externalMealPlanDate: (date: Date) => date,
  externalMealServingNutrition: () => ({
    calories: 43,
    protein: 1.5,
    carbs: 9.5,
    fat: 0.5,
    fiber: 1,
  }),
  saveExternalMealPlan: jest.fn(),
}));
jest.mock('@/services/mealPrep', () => ({ prepareMealPrepImport: jest.fn() }));
jest.mock('@/components/ai/AiOutputNotice', () => ({ AiOutputNotice: () => null }));
jest.mock('@/components/LoggyPose', () => ({ LoggyPose: () => null }));
jest.mock('platework/src/components/ProgressBar', () => ({
  ProgressBar: ({ percent }: { percent: number }) => (
    <div data-testid="check-progress" data-percent={percent} />
  ),
}));
jest.mock('platework/src/skin/SkinBox', () => ({
  SkinBox: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
jest.mock('platework/src/components/SectionLabel', () => ({
  SectionLabel: ({ children }: { children: string }) => <h2>{children}</h2>,
}));
jest.mock('@/components/modals/ConfirmationModal', () => ({
  ConfirmationModal: ({
    visible,
    title,
    message,
    confirmLabel,
    onClose,
    onConfirm,
  }: {
    visible: boolean;
    title: string;
    message: string;
    confirmLabel: string;
    onClose: () => void;
    onConfirm: () => void;
  }) =>
    visible ? (
      <div role="alertdialog">
        <span>{title}</span>
        <span>{message}</span>
        <button onClick={onClose}>common.cancel</button>
        <button onClick={onConfirm}>{confirmLabel}</button>
      </div>
    ) : null,
}));
jest.mock('platework/src/components/Button', () => ({
  Button: ({
    label,
    disabled,
    onPress,
  }: {
    label: string;
    disabled?: boolean;
    onPress: () => void;
  }) => (
    <button disabled={disabled} onClick={onPress}>
      {label}
    </button>
  ),
}));
jest.mock('platework/src/components/TextButton', () => ({
  TextButton: ({
    label,
    accessibilityLabel,
    testID,
    disabled,
    onPress,
  }: {
    label: string;
    accessibilityLabel?: string;
    testID?: string;
    disabled?: boolean;
    onPress: () => void;
  }) => (
    <button
      aria-label={accessibilityLabel}
      data-testid={testID}
      disabled={disabled}
      onClick={onPress}
    >
      {label}
    </button>
  ),
}));
const mockPicks: Record<string, UnifiedFoodResult> = {};
jest.mock('@/components/modals/FoodSearchModal', () => ({
  FoodSearchModal: ({
    visible,
    onClose,
    initialQuery,
    onFoodPicked,
  }: {
    visible: boolean;
    onClose: () => void;
    initialQuery: string;
    onFoodPicked: (food: UnifiedFoodResult) => void;
  }) =>
    visible ? (
      <div data-testid="food-search" data-query={initialQuery}>
        <button onClick={onClose}>Close search</button>
        {Object.entries(mockPicks).map(([label, food]) => (
          <button key={label} onClick={() => onFoodPicked(food)}>
            {label}
          </button>
        ))}
      </div>
    ) : null,
}));
jest.mock('@/components/modals/DatePickerInput', () => ({ DatePickerInput: () => null }));
jest.mock('@/components/modals/DatePickerModal', () => ({ DatePickerModal: () => null }));
let mockPastedText = '';
jest.mock('@/components/aiOnboarding/PasteJsonSheet', () => ({
  PasteJsonSheet: ({
    visible,
    error,
    onSubmit,
  }: {
    visible: boolean;
    error?: string | null;
    onSubmit: (text: string) => void;
  }) => (
    <>
      <span data-testid="paste-sheet-host" />
      {visible ? (
        <div data-testid="paste-sheet">
          {error}
          <button onClick={() => onSubmit(mockPastedText)}>Submit paste</button>
        </div>
      ) : null}
    </>
  ),
}));
jest.mock('@/components/modals/FullScreenModal', () => ({
  FullScreenModal: ({
    visible,
    onClose,
    children,
    footer,
    title,
    modals,
    scrollViewKey,
  }: {
    title: string;
    visible: boolean;
    onClose: () => void;
    children: React.ReactNode;
    footer?: React.ReactNode;
    modals?: React.ReactNode;
    scrollViewKey?: string;
  }) =>
    visible ? (
      <div>
        <button onClick={onClose}>Close {title}</button>
        <div key={scrollViewKey} data-testid="modal-body">
          {children}
        </div>
        {footer}
        {modals}
      </div>
    ) : null,
}));
jest.mock('@/components/externalAssistant/ExternalAssistantHandoff', () => ({
  ExternalAssistantHandoff: ({
    handoff,
  }: {
    handoff: {
      importFile: () => void;
      openPaste: () => void;
      fileError: string | null;
      linkError: string | null;
    };
  }) => (
    <>
      <button onClick={handoff.importFile}>Import file</button>
      <button onClick={handoff.openPaste}>Paste JSON</button>
      {handoff.fileError}
      {handoff.linkError}
    </>
  ),
}));

const corn = {
  source: 'off' as const,
  externalId: '0123456789012',
  name: 'Corn',
  grams: 100,
  nutritionPer100g: { calories: 86, protein: 3, carbs: 19, fat: 1, fiber: 2 },
};
const payload = {
  schema: 'musclog-meal-plan' as const,
  version: 1 as const,
  name: 'Weekday meals',
  recipes: [{ id: 'a', name: 'Corn bowl', servings: 2, ingredients: [corn] }],
  meals: [{ day: 1, mealType: 'lunch' as const, recipeId: 'a', servings: 1 }],
};
const resolved: ResolvedMealPlan = {
  ...payload,
  recipes: [
    {
      ...payload.recipes[0],
      ingredients: [{ ...corn, nutritionStatus: 'provided-fallback' }],
    },
  ],
};
const mixedPlan: ResolvedMealPlan = {
  ...resolved,
  recipes: [
    {
      ...resolved.recipes[0],
      ingredients: [
        { ...corn, nutritionStatus: 'provider', providerName: 'Sweet corn' },
        { ...corn, name: 'Beans', grams: 85, nutritionStatus: 'provided-fallback' },
        { ...corn, name: 'Rice', grams: 200, nutritionStatus: 'ai-estimate' },
      ],
    },
  ],
  meals: [payload.meals[0], { ...payload.meals[0], mealType: 'dinner' }],
};

const storedFood = (overrides: Record<string, unknown> = {}): UnifiedFoodResult => ({
  id: 'food-rice',
  name: 'Brown rice',
  description: '',
  source: 'local',
  _raw: {
    id: 'food-rice',
    name: 'Brown rice',
    resolvedNutritionBasis: 'per_100g',
    calories: 123,
    protein: 2.7,
    carbs: 25.6,
    fat: 1,
    fiber: 1.6,
    deletedAt: undefined,
    ...overrides,
  } as unknown as Food,
});

const renderIncoming = (plan: ResolvedMealPlan = resolved) => {
  jest.mocked(resolveMealPlanIngredients).mockResolvedValue(plan);
  return render(
    <ExternalMealPlanModal
      visible
      onClose={jest.fn()}
      incoming={{ key: 1, text: JSON.stringify(payload) }}
    />
  );
};

const openSearchFor = (testId: string) => {
  fireEvent.click(screen.getByTestId(testId));
  fireEvent.click(screen.getByRole('button', { name: 'food.estimateReview.replaceIngredient' }));
  return screen.getByTestId('food-search');
};

beforeEach(() => {
  jest.clearAllMocks();
  jest.mocked(useIsCramped).mockReturnValue(false);
  mockPlated = false;
  mockIntuitive = false;
  for (const key of Object.keys(mockPicks)) {
    delete mockPicks[key];
  }
  jest.mocked(resolveMealPlanIngredients).mockResolvedValue(resolved);
  jest.mocked(saveExternalMealPlan).mockResolvedValue(undefined);
});

it('opens each step on a fresh scroller and keeps the sheets mounted', async () => {
  let finishCheck: ((plan: ResolvedMealPlan) => void) | undefined;
  jest.mocked(resolveMealPlanIngredients).mockImplementationOnce(
    () =>
      new Promise<ResolvedMealPlan>((resolve) => {
        finishCheck = resolve;
      })
  );
  const view = render(<ExternalMealPlanModal visible onClose={jest.fn()} />);
  const handoffBody = screen.getByTestId('modal-body');
  const sheet = screen.getByTestId('paste-sheet-host');

  view.rerender(
    <ExternalMealPlanModal
      visible
      onClose={jest.fn()}
      incoming={{ key: 1, text: JSON.stringify(payload) }}
    />
  );
  const checkingBody = screen.getByTestId('modal-body');
  expect(checkingBody).not.toBe(handoffBody);

  await act(async () => finishCheck?.(resolved));
  const reviewBody = screen.getByTestId('modal-body');
  expect(reviewBody).not.toBe(checkingBody);

  fireEvent.click(screen.getByRole('button', { name: 'food.externalMealPlan.tryAnother' }));
  expect(screen.getByTestId('modal-body')).not.toBe(reviewBody);
  expect(screen.getByTestId('paste-sheet-host')).toBe(sheet);
});

it('previews file fallback explicitly and writes only after the user saves', async () => {
  const close = jest.fn();
  const created = jest.fn();
  jest
    .mocked(pickTextFile)
    .mockResolvedValue({ status: 'picked', text: JSON.stringify(payload), name: 'meal-plan.json' });
  render(<ExternalMealPlanModal visible onClose={close} onCreated={created} />);
  await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Import file' })));
  await screen.findByText('Weekday meals');
  expect(screen.getByText('food.externalMealPlan.providedFallback')).toBeTruthy();
  expect(screen.getByText('food.externalMealPlan.fallbackWarning')).toBeTruthy();
  expect(saveExternalMealPlan).not.toHaveBeenCalled();

  await act(async () =>
    fireEvent.click(screen.getByRole('button', { name: 'food.externalMealPlan.save' }))
  );
  await waitFor(() => expect(created).toHaveBeenCalledTimes(1));
  expect(saveExternalMealPlan).toHaveBeenCalledTimes(1);
  expect(saveExternalMealPlan).toHaveBeenCalledWith(
    resolved,
    expect.any(Date),
    expect.objectContaining({ 'provided-fallback': 'food.externalMealPlan.providedFallback' }),
    { reviewedLocalFoods: expect.any(Map) }
  );
  expect(close).toHaveBeenCalledTimes(1);
});

it('resolves an inbound fragment through the same review without saving', async () => {
  render(
    <ExternalMealPlanModal
      visible
      onClose={jest.fn()}
      incoming={{ key: 1, text: JSON.stringify(payload) }}
    />
  );
  await screen.findByText('Weekday meals');
  expect(resolveMealPlanIngredients).toHaveBeenCalledWith(payload, {
    signal: expect.any(AbortSignal),
    onProgress: expect.any(Function),
  });
  expect(saveExternalMealPlan).not.toHaveBeenCalled();
});

it.each([
  ['flat', false],
  ['plated', true],
])('keeps schedule and ingredient details readable in the %s skin', async (skin, plated) => {
  mockPlated = plated;
  const mixed: ResolvedMealPlan = {
    ...resolved,
    recipes: [
      {
        ...resolved.recipes[0],
        ingredients: [
          { ...corn, nutritionStatus: 'provider', providerName: 'Sweet corn' },
          { ...corn, name: 'Beans', grams: 85, nutritionStatus: 'provided-fallback' },
          { ...corn, name: 'Rice', grams: 200, nutritionStatus: 'ai-estimate' },
        ],
      },
    ],
    meals: [payload.meals[0], { ...payload.meals[0], mealType: 'dinner' }],
  };
  jest.mocked(resolveMealPlanIngredients).mockResolvedValue(mixed);
  render(
    <ExternalMealPlanModal
      visible
      onClose={jest.fn()}
      incoming={{ key: 1, text: JSON.stringify(payload) }}
    />
  );
  const schedule = within(await screen.findByTestId('external-plan-schedule'));
  expect(schedule.getAllByTestId(`review-${skin}`).length).toBeGreaterThan(0);
  expect(schedule.getAllByText('Corn bowl')).toHaveLength(2);
  expect(schedule.getAllByRole('heading')).toHaveLength(2);
  expect(schedule.queryByRole('button')).toBeNull();

  const recipes = within(screen.getByTestId('external-plan-recipes'));
  expect(recipes.getAllByTestId(`review-${skin}`).length).toBeGreaterThan(0);
  expect(recipes.getByText('85 g')).not.toBeNull();
  expect(recipes.getByText('food.foodDetails.perServing')).not.toBeNull();
  expect(recipes.getByText('43 kcal')).not.toBeNull();
  const tiles = within(recipes.getByTestId('meal-prep-macros'));
  expect(tiles.getByText('nutrition.protein')).not.toBeNull();
  expect(tiles.getByText('1.5 g')).not.toBeNull();
  expect(tiles.getByText('nutrition.carbs')).not.toBeNull();
  expect(tiles.getByText('9.5 g')).not.toBeNull();
  expect(tiles.getByText('nutrition.fat')).not.toBeNull();
  expect(tiles.getByText('0.5 g')).not.toBeNull();
  expect(tiles.getByText('nutrition.fiber')).not.toBeNull();
  expect(tiles.getByText('1 g')).not.toBeNull();
  expect(recipes.getByText('food.externalMealPlan.verified')).not.toBeNull();
  expect(recipes.getByText('food.externalMealPlan.providedFallback')).not.toBeNull();
  expect(recipes.getByText('food.externalMealPlan.aiEstimate')).not.toBeNull();
  expect(recipes.getByText('food.externalMealPlan.catalogueName')).not.toBeNull();
  const changeButtons = recipes.getAllByRole('button');
  expect(changeButtons).toHaveLength(3);
  for (const index of [0, 1, 2]) {
    expect(recipes.getByTestId(`external-plan-change-a-${index}`)).not.toBeNull();
  }
  expect(saveExternalMealPlan).not.toHaveBeenCalled();
});

it('puts each day beside its meals, and stacks them again when the screen is cramped', async () => {
  const { unmount } = renderIncoming(mixedPlan);
  const wide = await screen.findByTestId('external-plan-day-1');
  expect(wide.children).toHaveLength(2);
  expect(within(wide.children[0] as HTMLElement).getByRole('heading')).toBeTruthy();
  expect(within(wide.children[1] as HTMLElement).getAllByText('Corn bowl')).toHaveLength(2);
  unmount();

  jest.mocked(useIsCramped).mockReturnValue(true);
  renderIncoming(mixedPlan);
  const stacked = await screen.findByTestId('external-plan-day-1');
  expect(stacked.children).toHaveLength(3);
  expect(within(stacked.children[0] as HTMLElement).getByRole('heading')).toBeTruthy();
});

it('does not render nutrition tiles in intuitive eating mode', async () => {
  mockIntuitive = true;
  render(
    <ExternalMealPlanModal
      visible
      onClose={jest.fn()}
      incoming={{ key: 1, text: JSON.stringify(payload) }}
    />
  );
  expect(await screen.findByTestId('external-plan-recipes')).toBeTruthy();
  expect(screen.queryByTestId('meal-prep-macros')).toBeNull();
  expect(screen.queryByText('43 kcal')).toBeNull();
  expect(screen.getByText('food.externalMealPlan.providedFallback')).toBeTruthy();
});

it('aborts closed lookups and ignores late responses', async () => {
  let finish: (plan: ResolvedMealPlan) => void = () => {};
  jest.mocked(resolveMealPlanIngredients).mockImplementationOnce(
    () =>
      new Promise<ResolvedMealPlan>((resolve) => {
        finish = resolve;
      })
  );
  const close = jest.fn();
  render(
    <ExternalMealPlanModal
      visible
      onClose={close}
      incoming={{ key: 1, text: JSON.stringify(payload) }}
    />
  );
  await screen.findByText('food.externalMealPlan.checking');
  const signal = jest.mocked(resolveMealPlanIngredients).mock.calls[0][1]?.signal;
  fireEvent.click(screen.getByRole('button', { name: 'Close food.externalMealPlan.title' }));
  expect(signal?.aborted).toBe(true);
  await act(async () => finish(resolved));
  expect(screen.queryByText('Weekday meals')).toBeNull();
  expect(saveExternalMealPlan).not.toHaveBeenCalled();
});

it('shows what the plan holds and how many foods are checked while it looks them up', async () => {
  let report: (progress: { checked: number; total: number }) => void = () => {};
  let finish: (plan: ResolvedMealPlan) => void = () => {};
  jest.mocked(resolveMealPlanIngredients).mockImplementationOnce(
    (_plan, options) =>
      new Promise<ResolvedMealPlan>((resolve) => {
        report = options?.onProgress ?? report;
        finish = resolve;
      })
  );
  render(
    <ExternalMealPlanModal
      visible
      onClose={jest.fn()}
      incoming={{ key: 1, text: JSON.stringify(payload) }}
    />
  );

  await screen.findByText('food.externalMealPlan.checking');
  expect(screen.getByText('Weekday meals')).toBeTruthy();
  expect(screen.getByText('food.externalMealPlan.statRecipes')).toBeTruthy();
  expect(screen.getByText('food.externalMealPlan.statMeals')).toBeTruthy();
  expect(screen.getByText('food.externalMealPlan.statIngredients')).toBeTruthy();
  expect(screen.queryByTestId('check-progress')).toBeNull();

  act(() => report({ checked: 0, total: 4 }));
  expect(screen.getByTestId('check-progress').getAttribute('data-percent')).toBe('0');
  act(() => report({ checked: 3, total: 4 }));
  expect(screen.getByTestId('check-progress').getAttribute('data-percent')).toBe('75');
  expect(screen.getByText('food.externalMealPlan.checkingFoods')).toBeTruthy();

  await act(async () => finish(resolved));
  expect(screen.queryByTestId('check-progress')).toBeNull();
  expect(screen.queryByText('food.externalMealPlan.checking')).toBeNull();
});

it('goes straight to the check for valid pasted JSON, without opening the paste sheet', async () => {
  let finish: (plan: ResolvedMealPlan) => void = () => {};
  jest.mocked(resolveMealPlanIngredients).mockImplementationOnce(
    () =>
      new Promise<ResolvedMealPlan>((resolve) => {
        finish = resolve;
      })
  );
  jest.mocked(Clipboard.getStringAsync).mockResolvedValueOnce(JSON.stringify(payload));
  render(<ExternalMealPlanModal visible onClose={jest.fn()} />);
  fireEvent.click(screen.getByRole('button', { name: 'Paste JSON' }));

  await screen.findByText('food.externalMealPlan.checking');
  expect(screen.queryByTestId('paste-sheet')).toBeNull();

  await act(async () => finish(resolved));
  await screen.findByText('Weekday meals');
  expect(screen.queryByTestId('paste-sheet')).toBeNull();
});

it('brings the paste sheet back with the error when the check fails', async () => {
  jest.mocked(resolveMealPlanIngredients).mockRejectedValueOnce(new Error('offline'));
  jest.mocked(Clipboard.getStringAsync).mockResolvedValueOnce(JSON.stringify(payload));
  render(<ExternalMealPlanModal visible onClose={jest.fn()} />);
  fireEvent.click(screen.getByRole('button', { name: 'Paste JSON' }));

  const sheet = await screen.findByTestId('paste-sheet');
  expect(within(sheet).getByText('food.externalMealPlan.couldNotCheck')).toBeTruthy();
  expect(screen.queryByText('food.externalMealPlan.checking')).toBeNull();
});

it('ignores progress reported by a lookup that was replaced', async () => {
  let reportOld: (progress: { checked: number; total: number }) => void = () => {};
  jest
    .mocked(resolveMealPlanIngredients)
    .mockImplementationOnce(
      (_plan, options) =>
        new Promise<ResolvedMealPlan>(() => {
          reportOld = options?.onProgress ?? reportOld;
        })
    )
    .mockImplementationOnce(() => new Promise<ResolvedMealPlan>(() => {}));
  const { rerender } = render(
    <ExternalMealPlanModal
      visible
      onClose={jest.fn()}
      incoming={{ key: 1, text: JSON.stringify(payload) }}
    />
  );
  await screen.findByText('food.externalMealPlan.checking');
  rerender(
    <ExternalMealPlanModal
      visible
      onClose={jest.fn()}
      incoming={{ key: 2, text: JSON.stringify({ ...payload, name: 'New plan' }) }}
    />
  );
  await screen.findByText('New plan');

  act(() => reportOld({ checked: 2, total: 2 }));
  expect(screen.queryByTestId('check-progress')).toBeNull();
});

it('replaces an earlier lookup when a different assistant link arrives', async () => {
  let finishOld: (plan: ResolvedMealPlan) => void = () => {};
  jest
    .mocked(resolveMealPlanIngredients)
    .mockImplementationOnce(
      () =>
        new Promise<ResolvedMealPlan>((resolve) => {
          finishOld = resolve;
        })
    )
    .mockResolvedValueOnce({ ...resolved, name: 'New plan' });

  const close = jest.fn();
  const { rerender } = render(
    <ExternalMealPlanModal
      visible
      onClose={close}
      incoming={{ key: 1, text: JSON.stringify(payload) }}
    />
  );
  await screen.findByText('food.externalMealPlan.checking');
  const oldSignal = jest.mocked(resolveMealPlanIngredients).mock.calls[0][1]?.signal;
  rerender(
    <ExternalMealPlanModal
      visible
      onClose={close}
      incoming={{ key: 2, text: JSON.stringify({ ...payload, name: 'New plan' }) }}
    />
  );
  await screen.findByText('New plan');
  expect(oldSignal?.aborted).toBe(true);
  await act(async () => finishOld(resolved));
  expect(screen.queryByText('Weekday meals')).toBeNull();
  expect(saveExternalMealPlan).not.toHaveBeenCalled();
});

it('replaces an ingredient with an own food and saves the reviewed food with the plan', async () => {
  mockPicks['Pick brown rice'] = storedFood();
  renderIncoming(mixedPlan);
  await screen.findByText('Weekday meals');

  const search = openSearchFor('external-plan-change-a-0');
  expect(search.getAttribute('data-query')).toBe('Corn');
  await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Pick brown rice' })));
  expect(within(screen.getByTestId('external-plan-recipes')).queryByText('Brown rice')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'food.estimateReview.applyChanges' }));

  expect(screen.queryByTestId('food-search')).toBeNull();
  const recipes = within(screen.getByTestId('external-plan-recipes'));
  expect(recipes.getByText('Brown rice')).not.toBeNull();
  expect(recipes.getByText('100 g')).not.toBeNull();
  expect(recipes.getByText('food.estimateReview.yourFood')).not.toBeNull();
  expect(recipes.queryByText('Corn')).toBeNull();
  expect(recipes.getByText('Beans')).not.toBeNull();
  expect(recipes.getByText('Rice')).not.toBeNull();
  expect(saveExternalMealPlan).not.toHaveBeenCalled();

  fireEvent.click(screen.getByRole('button', { name: 'food.externalMealPlan.save' }));
  await waitFor(() => expect(saveExternalMealPlan).toHaveBeenCalledTimes(1));
  const [savedPlan, , , options] = jest.mocked(saveExternalMealPlan).mock.calls[0];
  const ingredient = savedPlan.recipes[0].ingredients[0];
  expect(ingredient).toEqual({
    name: 'Brown rice',
    grams: 100,
    source: 'ai',
    externalId: null,
    nutritionPer100g: { calories: 123, protein: 2.7, carbs: 25.6, fat: 1, fiber: 1.6 },
    nutritionStatus: 'ai-estimate',
  });
  expect(options?.reviewedLocalFoods.get(ingredient)).toBe('food-rice');
});

it('drops the fallback warning once the only unverified ingredient is replaced by an own food', async () => {
  mockPicks['Pick brown rice'] = storedFood();
  renderIncoming(resolved);
  await screen.findByText('food.externalMealPlan.fallbackWarning');

  openSearchFor('external-plan-change-a-0');
  await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Pick brown rice' })));
  expect(within(screen.getByTestId('external-plan-recipes')).queryByText('Brown rice')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'food.estimateReview.applyChanges' }));

  expect(screen.queryByText('food.externalMealPlan.fallbackWarning')).toBeNull();
});

it('keeps the fallback warning while another unverified ingredient remains', async () => {
  mockPicks['Pick brown rice'] = storedFood();
  renderIncoming({
    ...resolved,
    recipes: [
      {
        ...resolved.recipes[0],
        ingredients: [
          { ...corn, nutritionStatus: 'provided-fallback' },
          { ...corn, name: 'Beans', grams: 85, nutritionStatus: 'provided-fallback' },
        ],
      },
    ],
  });
  await screen.findByText('food.externalMealPlan.fallbackWarning');

  openSearchFor('external-plan-change-a-0');
  await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Pick brown rice' })));
  expect(within(screen.getByTestId('external-plan-recipes')).queryByText('Brown rice')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'food.estimateReview.applyChanges' }));

  expect(screen.getByText('Brown rice')).not.toBeNull();
  expect(screen.getByText('food.externalMealPlan.fallbackWarning')).not.toBeNull();
});

it.each([
  [
    'a per-serving food',
    'Pick per serving',
    storedFood({ resolvedNutritionBasis: 'per_serving' }),
    'error',
    'food.estimateReview.perServing',
  ],
  [
    'implausible nutrition',
    'Pick implausible',
    storedFood({ calories: 400, protein: 60, carbs: 60, fat: 60, fiber: 0 }),
    'error',
    'food.estimateReview.noNutrition',
  ],
  [
    'an unsupported source',
    'Pick cnf',
    { id: 'cnf:1', name: 'Rice', description: '', source: 'cnf' } as UnifiedFoodResult,
    'error',
    'food.externalMealPlan.unsupportedFood',
  ],
])('refuses %s and leaves the ingredient unchanged', async (_case, label, food, level, message) => {
  mockPicks[label] = food;
  renderIncoming(mixedPlan);
  await screen.findByText('Weekday meals');

  openSearchFor('external-plan-change-a-0');
  await act(async () => fireEvent.click(screen.getByRole('button', { name: label })));

  expect(mockShowSnackbar).toHaveBeenCalledWith(level, message);
  expect(screen.queryByTestId('food-search')).toBeNull();
  const recipes = within(screen.getByTestId('external-plan-recipes'));
  expect(recipes.getByText('Corn')).not.toBeNull();
  expect(recipes.queryByText('Brown rice')).toBeNull();
  expect(recipes.queryByText('food.estimateReview.yourFood')).toBeNull();
  expect(saveExternalMealPlan).not.toHaveBeenCalled();
});

it('closing the ingredient search without a pick changes nothing', async () => {
  mockPicks['Pick brown rice'] = storedFood();
  renderIncoming(mixedPlan);
  await screen.findByText('Weekday meals');

  openSearchFor('external-plan-change-a-0');
  fireEvent.click(screen.getByRole('button', { name: 'Close search' }));

  expect(screen.queryByTestId('food-search')).toBeNull();
  const recipes = within(screen.getByTestId('external-plan-recipes'));
  expect(recipes.getByText('Corn')).not.toBeNull();
  expect(recipes.queryByText('Brown rice')).toBeNull();
  expect(mockShowSnackbar).not.toHaveBeenCalled();
  expect(saveExternalMealPlan).not.toHaveBeenCalled();
});

it('a replacement does not leak into the next import of the same plan', async () => {
  mockPicks['Pick brown rice'] = storedFood();
  jest
    .mocked(pickTextFile)
    .mockResolvedValue({ status: 'picked', text: JSON.stringify(payload), name: 'meal-plan.json' });
  renderIncoming(resolved);
  await screen.findByText('food.externalMealPlan.fallbackWarning');

  openSearchFor('external-plan-change-a-0');
  await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Pick brown rice' })));
  expect(within(screen.getByTestId('external-plan-recipes')).queryByText('Brown rice')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'food.estimateReview.applyChanges' }));
  expect(screen.getByText('Brown rice')).not.toBeNull();

  fireEvent.click(screen.getByRole('button', { name: 'food.externalMealPlan.tryAnother' }));
  expect(screen.queryByText('Weekday meals')).toBeNull();

  fireEvent.click(screen.getByRole('button', { name: 'Import file' }));
  await screen.findByText('Weekday meals');
  const recipes = within(screen.getByTestId('external-plan-recipes'));
  expect(recipes.getByText('Corn')).not.toBeNull();
  expect(recipes.queryByText('Brown rice')).toBeNull();
  expect(recipes.queryByText('food.estimateReview.yourFood')).toBeNull();
});

it('shows the portion in the shared nutrition card and offers the macro-based calories there', async () => {
  const mismatched: ResolvedMealPlan = {
    ...resolved,
    recipes: [
      {
        ...resolved.recipes[0],
        ingredients: [
          {
            ...corn,
            nutritionPer100g: { ...corn.nutritionPer100g, calories: 20 },
            nutritionStatus: 'ai-estimate',
          },
        ],
      },
    ],
  };
  renderIncoming(mismatched);
  await screen.findByText('Weekday meals');
  fireEvent.click(screen.getByTestId('external-plan-change-a-0'));
  const card = within(screen.getByTestId('details-card'));
  expect(card.getByText('Corn')).not.toBeNull();
  expect(screen.getByTestId('details-kcal').textContent).toBe('20');
  fireEvent.change(screen.getByLabelText('food.foodDetails.portionSize'), {
    target: { value: '200' },
  });
  expect(screen.getByTestId('details-grams').textContent).toBe('200');
  expect(screen.getByTestId('details-kcal').textContent).toBe('40');
  fireEvent.click(screen.getByTestId('details-accept-calories'));
  expect(screen.queryByTestId('details-accept-calories')).toBeNull();
  expect(Number(screen.getByTestId('details-kcal').textContent)).toBeGreaterThan(150);
  fireEvent.click(screen.getByRole('button', { name: 'food.estimateReview.applyChanges' }));
  fireEvent.click(screen.getByRole('button', { name: 'food.externalMealPlan.save' }));
  await waitFor(() => expect(saveExternalMealPlan).toHaveBeenCalledTimes(1));
  const ingredient = jest.mocked(saveExternalMealPlan).mock.calls[0][0].recipes[0].ingredients[0];
  expect(ingredient.grams).toBe(200);
  expect(ingredient.nutritionPer100g.calories).toBeGreaterThan(75);
});

it('edits portion and nutrients, checks calories and detaches the catalogue identity only on Apply', async () => {
  renderIncoming(mixedPlan);
  await screen.findByText('Weekday meals');
  fireEvent.click(screen.getByTestId('external-plan-change-a-0'));
  expect(
    (screen.getByRole('button', { name: 'food.externalMealPlan.save' }) as HTMLButtonElement)
      .disabled
  ).toBe(true);
  fireEvent.change(screen.getByLabelText('food.foodDetails.portionSize'), {
    target: { value: '125' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'common.edit' }));
  fireEvent.change(screen.getByLabelText('food.newCustomFood.foodName'), {
    target: { value: 'Edited corn' },
  });
  fireEvent.change(screen.getByLabelText('food.newCustomFood.calories'), {
    target: { value: '10' },
  });
  expect(screen.getAllByText('food.foodDetails.caloriesTooLowTitle').length).toBeGreaterThan(0);
  fireEvent.click(screen.getByRole('button', { name: 'food.foodDetails.caloriesTooLowAction' }));
  fireEvent.click(screen.getByRole('button', { name: 'common.save' }));
  const recipes = within(screen.getByTestId('external-plan-recipes'));
  expect(recipes.queryByText('Edited corn')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'food.estimateReview.applyChanges' }));
  expect(recipes.getByText('Edited corn')).toBeTruthy();
  expect(recipes.getByText('125 g')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'food.externalMealPlan.save' }));
  await waitFor(() => expect(saveExternalMealPlan).toHaveBeenCalledTimes(1));
  const ingredient = jest.mocked(saveExternalMealPlan).mock.calls[0][0].recipes[0].ingredients[0];
  expect(ingredient).toMatchObject({
    name: 'Edited corn',
    grams: 125,
    source: 'ai',
    externalId: null,
    nutritionPer100g: { calories: 93 },
  });
});

it('discarding the detail leaves the original and prevents removing the last ingredient', async () => {
  renderIncoming(resolved);
  await screen.findByText('Weekday meals');
  fireEvent.click(screen.getByTestId('external-plan-change-a-0'));
  expect(screen.queryByRole('button', { name: 'food.estimateReview.removeIngredient' })).toBeNull();
  fireEvent.change(screen.getByLabelText('food.foodDetails.portionSize'), {
    target: { value: '150' },
  });
  fireEvent.click(
    screen.getByRole('button', { name: 'Close food.estimateReview.ingredientDetails' })
  );
  expect(within(screen.getByTestId('external-plan-recipes')).getByText('100 g')).toBeTruthy();
});

it('removes just the targeted ingredient without saving anything', async () => {
  renderIncoming(mixedPlan);
  await screen.findByText('Weekday meals');
  fireEvent.click(screen.getByTestId('external-plan-change-a-1'));
  fireEvent.click(screen.getByRole('button', { name: 'food.estimateReview.removeIngredient' }));
  expect(screen.getByText('food.estimateReview.removeTitle')).toBeTruthy();
  expect(within(screen.getByTestId('external-plan-recipes')).getByText('Beans')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'common.cancel' }));
  expect(screen.queryByText('food.estimateReview.removeTitle')).toBeNull();
  expect(within(screen.getByTestId('external-plan-recipes')).getByText('Beans')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'food.estimateReview.removeIngredient' }));
  fireEvent.click(screen.getByRole('button', { name: 'food.estimateReview.removeConfirm' }));
  expect(within(screen.getByTestId('external-plan-recipes')).queryByText('Beans')).toBeNull();
  expect(saveExternalMealPlan).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'food.externalMealPlan.save' }));
  await waitFor(() => expect(saveExternalMealPlan).toHaveBeenCalledTimes(1));
  expect(
    jest.mocked(saveExternalMealPlan).mock.calls[0][0].recipes[0].ingredients.map((i) => i.name)
  ).toEqual(['Corn', 'Rice']);
});

it('forwards volume entry edits from ingredient details into saveExternalMealPlan', async () => {
  renderIncoming(resolved);
  await screen.findByText('Weekday meals');

  fireEvent.click(screen.getByTestId('external-plan-change-a-0'));
  fireEvent.click(screen.getByRole('button', { name: 'set-volume-cup' }));
  expect(screen.getByTestId('amount-unit').textContent).toBe('cup');
  fireEvent.click(screen.getByRole('button', { name: 'food.estimateReview.applyChanges' }));

  // Reopening details preserves the volume entry
  fireEvent.click(screen.getByTestId('external-plan-change-a-0'));
  expect(screen.getByTestId('amount-unit').textContent).toBe('cup');
  expect(screen.getByTestId('amount-entered').textContent).toBe('1');
  expect(screen.getByTestId('amount-density').textContent).toBe('0.8');
  fireEvent.click(screen.getByRole('button', { name: 'food.estimateReview.applyChanges' }));

  fireEvent.click(screen.getByRole('button', { name: 'food.externalMealPlan.save' }));
  await waitFor(() => expect(saveExternalMealPlan).toHaveBeenCalledTimes(1));
  const savedVolumeIngredient =
    jest.mocked(saveExternalMealPlan).mock.calls[0][0].recipes[0].ingredients[0];
  expect(savedVolumeIngredient).toMatchObject({
    grams: 200,
    volume: { enteredUnit: 'cup', enteredAmount: 1, gramsPerMl: 0.8 },
  });
});

it('strips stale volume entry fields when switching an ingredient back to grams', async () => {
  renderIncoming({
    ...resolved,
    recipes: [
      {
        ...resolved.recipes[0],
        ingredients: [
          {
            ...corn,
            grams: 200,
            volume: { enteredUnit: 'cup', enteredAmount: 1, gramsPerMl: 0.8 },
            nutritionStatus: 'provided-fallback',
          },
        ],
      },
    ],
  });
  await screen.findByText('Weekday meals');

  fireEvent.click(screen.getByTestId('external-plan-change-a-0'));
  expect(screen.getByTestId('amount-unit').textContent).toBe('cup');
  fireEvent.change(screen.getByLabelText('food.foodDetails.portionSize'), {
    target: { value: '150' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'food.estimateReview.applyChanges' }));

  fireEvent.click(screen.getByRole('button', { name: 'food.externalMealPlan.save' }));
  await waitFor(() => expect(saveExternalMealPlan).toHaveBeenCalledTimes(1));
  const savedMassIngredient =
    jest.mocked(saveExternalMealPlan).mock.calls[0][0].recipes[0].ingredients[0];
  expect(savedMassIngredient.grams).toBe(150);
  expect(savedMassIngredient.volume).toBeUndefined();
});
