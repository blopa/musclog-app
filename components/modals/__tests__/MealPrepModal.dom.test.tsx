import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';

import { MealPrepModal } from '@/components/modals/MealPrepModal';
import { PlannedFoodSection } from '@/components/nutrition/mealPrep/PlannedFoodSection';

const mockList = jest.fn();
const mockSetPlanningEnabled = jest.fn(async (_value: boolean) => {});
const mockLogPortion = jest.fn(async (_params: unknown) => {});
const mockLogReservation = jest.fn(async (_params: unknown) => {});
const mockSaveReservations = jest.fn(async (_params: unknown) => {});
const mockSaveShoppingItem = jest.fn(async (_params: unknown) => {});
const mockShoppingList = jest.fn<Promise<unknown[]>, [unknown?]>(async () => []);
const mockUndo = jest.fn();
const mockObserver = jest.fn(() => () => {});

jest.mock('lucide-react-native', () => {
  const icon = () => null;
  return new Proxy(
    { __esModule: true },
    {
      get: (_target, key) => (key === '__esModule' ? true : icon),
    }
  );
});
jest.mock('@/services/mealPrep', () => ({
  mealPrep: {
    list: () => mockList(),
    setPlanningEnabled: (value: boolean) => mockSetPlanningEnabled(value),
    subscribe: (...args: []) => mockObserver(...args),
    logPortion: (params: unknown) => mockLogPortion(params),
    logReservation: (params: unknown) => mockLogReservation(params),
    saveReservations: (params: unknown) => mockSaveReservations(params),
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
jest.mock('@/hooks/useTheme', () => ({ useTheme: () => require('@/theme').darkTheme }));
jest.mock('@/hooks/useSettings', () => ({ useSettings: () => ({ intuitiveEatingMode: false }) }));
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
    footer,
    children,
  }: {
    title: string;
    footer?: ReactNode;
    children: ReactNode;
  }) => (
    <section aria-label={title}>
      <h2>{title}</h2>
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
  mockList.mockResolvedValue({
    batches: [batch],
    cookPlans: [],
    reservations: [reservation],
    budgets: [],
  });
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
