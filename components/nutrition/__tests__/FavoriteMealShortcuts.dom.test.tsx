import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';

import { FavoriteMealShortcuts } from '@/components/nutrition/FavoriteMealShortcuts';
import { FoodMealTrackingActionService } from '@/database/services/FoodMealTrackingActionService';
import { resolveMeals } from '@/database/services/mealResolution';
import { MealService } from '@/database/services/MealService';
import { NutritionService } from '@/database/services/NutritionService';
import { handleError } from '@/utils/handleError';
import { showUndoSnackbar } from '@/utils/undoSnackbar';

jest.mock('@/lang/lang', () => ({
  __esModule: true,
  LOCALE_MAP: { 'en-US': require('date-fns/locale').enUS },
  default: { t: (key: string) => key, language: 'en-US', resolvedLanguage: 'en-US' },
}));
jest.mock('@/database/database-instance', () => ({
  database: { withChangesForTables: () => ({ subscribe: () => ({ unsubscribe: jest.fn() }) }) },
}));
jest.mock('@/database/services/FoodMealTrackingActionService', () => ({
  FoodMealTrackingActionService: { logResolvedMeal: jest.fn() },
}));
jest.mock('@/database/services/MealService', () => ({
  MealService: { getFavoriteMeals: jest.fn() },
}));
jest.mock('@/database/services/mealResolution', () => ({ resolveMeals: jest.fn() }));
jest.mock('@/database/services/NutritionService', () => ({
  NutritionService: { deleteNutritionLogsBatch: jest.fn() },
}));
jest.mock('@/utils/feedbackHaptics', () => ({ confirmHaptic: jest.fn() }));
jest.mock('@/utils/undoSnackbar', () => ({ showUndoSnackbar: jest.fn() }));
jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));
jest.mock('@/components/nutrition/MealMacroIcon', () => ({ MealMacroIcon: () => null }));
jest.mock('platework/src/components/GenericCard', () => ({
  GenericCard: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
jest.mock('platework/src/components/Button', () => ({
  Button: ({
    label,
    onPress,
    disabled,
  }: {
    label: string;
    onPress: () => void;
    disabled: boolean;
  }) => (
    <button type="button" disabled={disabled} onClick={onPress}>
      {label}
    </button>
  ),
}));
jest.mock('@/hooks/useTheme', () => ({ useTheme: () => require('@/theme').darkTheme }));
jest.mock('@/hooks/useEnergyUnit', () => ({
  useEnergyUnit: () => ({ formatEnergyWithUnit: (value: number) => value + ' kcal' }),
}));
let mockIntuitive = false;
jest.mock('@/hooks/useSettings', () => ({
  useSettings: () => ({ units: 'metric', intuitiveEatingMode: mockIntuitive }),
}));
jest.mock('react-i18next', () => ({
  useTranslation: () => ({
    i18n: { language: 'en-US' },
    t: (key: string, args?: { first: string; second: string }) =>
      key === 'common.joinBullet' ? [args?.first, args?.second].join(' · ') : key,
  }),
}));

const meal = {
  id: 'm',
  name: 'Oats',
  resolvedNutritionBasis: 'per_serving',
  recipeServingsCount: 4,
};
const recipe = {
  meal,
  rawGrams: 800,
  totalNutrients: { calories: 1200 },
  lines: [{ foodId: 'a' }],
  issues: [],
};
const log = FoodMealTrackingActionService.logResolvedMeal as jest.Mock;
const props = {
  onClose: jest.fn(),
  onLogged: jest.fn(),
  onFirstNutritionLog: jest.fn(),
  onFavoriteMealPress: jest.fn(),
  mealType: 'dinner' as const,
  logDate: new Date(2026, 6, 4),
};

beforeEach(() => {
  jest.clearAllMocks();
  mockIntuitive = false;
  (MealService.getFavoriteMeals as jest.Mock).mockResolvedValue([meal]);
  (resolveMeals as jest.Mock).mockResolvedValue(new Map([[meal.id, recipe]]));
});

it('skips resolution and renders nothing without favorites', async () => {
  (MealService.getFavoriteMeals as jest.Mock).mockResolvedValue([]);
  await act(async () => {
    render(<FavoriteMealShortcuts {...props} />);
  });
  await waitFor(() => expect(MealService.getFavoriteMeals).toHaveBeenCalled());
  expect(resolveMeals).not.toHaveBeenCalled();
  expect(screen.queryByRole('button')).toBeNull();
});

it('lists favorites by name, whatever order they were saved in', async () => {
  const named = (id: string, name: string) => ({ ...recipe, meal: { ...meal, id, name } });
  const saved = [named('z', 'Ziti'), named('a', 'Apple pie'), named('m', 'Miso soup')];
  (MealService.getFavoriteMeals as jest.Mock).mockResolvedValue(saved.map((item) => item.meal));
  (resolveMeals as jest.Mock).mockImplementation(
    async (ids: string[]) =>
      new Map(ids.map((id) => [id, saved.find((item) => item.meal.id === id)]))
  );
  render(<FavoriteMealShortcuts {...props} />);
  await screen.findByText('Ziti');
  expect(
    screen.getAllByText(/^(Ziti|Apple pie|Miso soup)$/).map((node) => node.textContent)
  ).toEqual(['Apple pie', 'Miso soup', 'Ziti']);
});

it('opens the editor for the chosen meal without logging or showing calories in intuitive mode', async () => {
  mockIntuitive = true;
  render(<FavoriteMealShortcuts {...props} />);
  fireEvent.click(await screen.findByText('Oats'));
  expect(screen.queryByText(/kcal/)).toBeNull();
  expect(props.onFavoriteMealPress).toHaveBeenCalledWith(meal, 'dinner');
  expect(props.onClose).toHaveBeenCalled();
  expect(log).not.toHaveBeenCalled();
});

it('adds one serving on the selected day once and undoes only the new rows', async () => {
  const created = [{ id: 'new-1' }, { id: 'new-2' }];
  let finish!: (value: typeof created) => void;
  log.mockReturnValueOnce(
    new Promise((resolve) => {
      finish = resolve;
    })
  );
  render(<FavoriteMealShortcuts {...props} />);
  await screen.findByText(/300 kcal/);
  const add = screen.getByText('common.a11y.add');
  fireEvent.click(add);
  fireEvent.click(add);
  expect(log).toHaveBeenCalledTimes(1);
  expect(log).toHaveBeenCalledWith(recipe, 'dinner', 0.25, expect.any(Date));
  expect(log.mock.calls[0][3].toDateString()).toBe(props.logDate.toDateString());
  expect(props.onClose).not.toHaveBeenCalled();
  await act(async () => finish(created));
  expect(props.onClose).toHaveBeenCalledTimes(1);
  expect(props.onFirstNutritionLog).toHaveBeenCalledTimes(1);
  expect(props.onLogged).toHaveBeenCalledTimes(1);
  await jest.mocked(showUndoSnackbar).mock.calls[0][0].undo();
  expect(NutritionService.deleteNutritionLogsBatch).toHaveBeenCalledWith(created);
  expect(props.onLogged).toHaveBeenCalledTimes(2);
});

it('keeps the sheet open and permits retry on failure', async () => {
  log.mockRejectedValueOnce(new Error('DB unavailable')).mockResolvedValueOnce([{ id: 'ok' }]);
  render(<FavoriteMealShortcuts {...props} />);
  const add = await screen.findByText('common.a11y.add');
  fireEvent.click(add);
  await waitFor(() => expect(handleError).toHaveBeenCalled());
  expect(props.onClose).not.toHaveBeenCalled();
  expect(showUndoSnackbar).not.toHaveBeenCalled();
  fireEvent.click(add);
  await waitFor(() => expect(props.onClose).toHaveBeenCalled());
});
