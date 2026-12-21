import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';

import { ExternalMealPlanModal } from '@/components/modals/ExternalMealPlanModal';
import {
  type ResolvedMealPlan,
  resolveMealPlanIngredients,
} from '@/services/mealPlanIngredientResolution';
import { saveExternalMealPlan } from '@/services/saveExternalMealPlan';
import { pickTextFile } from '@/utils/pickTextFile';

jest.mock('lucide-react-native', () => ({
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
jest.mock('@/hooks/useDisplayFont', () => ({ useDisplayFont: () => undefined }));
jest.mock('@/components/theme/IconBadge', () => ({ IconBadge: () => null }));
jest.mock('@/components/skin/SkinReadout', () => ({
  SkinReadout: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
jest.mock('@/components/skin/SkinSurface', () => ({
  SkinSurface: ({ children }: { children: React.ReactNode }) => (
    <div data-testid="review-plated">{children}</div>
  ),
}));
jest.mock('@/components/cards/GenericCard', () => ({
  GenericCard: ({ children }: { children: React.ReactNode }) => (
    <div data-testid="review-flat">{children}</div>
  ),
}));
jest.mock('@/hooks/useSettings', () => ({
  useSettings: () => ({ intuitiveEatingMode: mockIntuitive }),
}));
jest.mock('@/hooks/useEnergyUnit', () => ({
  useEnergyUnit: () => ({ formatEnergyWithUnit: (kcal: number) => `${kcal} kcal` }),
}));
jest.mock('@/context/SnackbarContext', () => ({
  useSnackbar: () => ({ showSnackbar: jest.fn() }),
}));
jest.mock('@/hooks/useCopyText', () => ({ useCopyText: () => jest.fn() }));
jest.mock('@/hooks/useNativeShareText', () => ({
  useNativeShareText: () => ({ shareText: jest.fn() }),
}));
jest.mock('expo-clipboard', () => ({ setStringAsync: jest.fn() }));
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
jest.mock('@/components/skin/SkinBox', () => ({
  SkinBox: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
jest.mock('@/components/theme/SectionLabel', () => ({
  SectionLabel: ({ children }: { children: string }) => <h2>{children}</h2>,
}));
jest.mock('@/components/theme/Button', () => ({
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
jest.mock('@/components/theme/TextButton', () => ({
  TextButton: ({ label, onPress }: { label: string; onPress: () => void }) => (
    <button onClick={onPress}>{label}</button>
  ),
}));
jest.mock('@/components/modals/DatePickerInput', () => ({ DatePickerInput: () => null }));
jest.mock('@/components/modals/DatePickerModal', () => ({ DatePickerModal: () => null }));
jest.mock('@/components/aiOnboarding/PasteJsonSheet', () => ({ PasteJsonSheet: () => null }));
jest.mock('@/components/modals/FullScreenModal', () => ({
  FullScreenModal: ({
    visible,
    onClose,
    children,
    footer,
  }: {
    visible: boolean;
    onClose: () => void;
    children: React.ReactNode;
    footer?: React.ReactNode;
  }) =>
    visible ? (
      <div>
        <button onClick={onClose}>Close</button>
        {children}
        {footer}
      </div>
    ) : null,
}));
jest.mock('@/components/externalAssistant/ExternalAssistantHandoff', () => ({
  ExternalAssistantHandoff: ({
    handoff,
  }: {
    handoff: { importFile: () => void; fileError: string | null; linkError: string | null };
  }) => (
    <>
      <button onClick={handoff.importFile}>Import file</button>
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

beforeEach(() => {
  jest.clearAllMocks();
  mockPlated = false;
  mockIntuitive = false;
  jest.mocked(resolveMealPlanIngredients).mockResolvedValue(resolved);
  jest.mocked(saveExternalMealPlan).mockResolvedValue(undefined);
});

it('previews file fallback explicitly and writes only after the user saves', async () => {
  const close = jest.fn();
  const created = jest.fn();
  jest
    .mocked(pickTextFile)
    .mockResolvedValue({ status: 'picked', text: JSON.stringify(payload), name: 'meal-plan.json' });
  render(<ExternalMealPlanModal visible onClose={close} onCreated={created} />);
  fireEvent.click(screen.getByRole('button', { name: 'Import file' }));
  await screen.findByText('Weekday meals');
  expect(screen.getByText('food.externalMealPlan.providedFallback')).toBeTruthy();
  expect(screen.getByText('food.externalMealPlan.fallbackWarning')).toBeTruthy();
  expect(saveExternalMealPlan).not.toHaveBeenCalled();

  fireEvent.click(screen.getByRole('button', { name: 'food.externalMealPlan.save' }));
  await waitFor(() => expect(created).toHaveBeenCalledTimes(1));
  expect(saveExternalMealPlan).toHaveBeenCalledTimes(1);
  expect(saveExternalMealPlan).toHaveBeenCalledWith(
    resolved,
    expect.any(Date),
    expect.objectContaining({ 'provided-fallback': 'food.externalMealPlan.providedFallback' })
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
  expect(schedule.getByTestId(`review-${skin}`)).not.toBeNull();
  expect(schedule.getAllByText('Corn bowl')).toHaveLength(2);
  expect(schedule.getAllByRole('heading')).toHaveLength(2);
  expect(schedule.queryByRole('button')).toBeNull();

  const recipes = within(screen.getByTestId('external-plan-recipes'));
  expect(recipes.getByTestId(`review-${skin}`)).not.toBeNull();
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
  expect(recipes.queryByRole('button')).toBeNull();
  expect(saveExternalMealPlan).not.toHaveBeenCalled();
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
  fireEvent.click(screen.getByRole('button', { name: 'Close' }));
  expect(signal?.aborted).toBe(true);
  await act(async () => finish(resolved));
  expect(screen.queryByText('Weekday meals')).toBeNull();
  expect(saveExternalMealPlan).not.toHaveBeenCalled();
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
