import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import type { ReactNode } from 'react';

import { FoodDayReviewModal } from '@/components/modals/FoodDayReviewModal';
import type { FoodDayMeal } from '@/utils/foodDayReview';
import { handleError } from '@/utils/handleError';

const mockShowSnackbar = jest.fn();
let mockLogs: { type: string }[] = [];

let mockIntuitive = false;
let mockStoredFoods = new Map<string, { name: string }>();

jest.mock('@/lang/lang', () => ({
  __esModule: true,
  default: { t: (key: string) => key, language: 'en-US', resolvedLanguage: 'en-US' },
  DEFAULT_LANG: 'en-US',
}));
jest.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, values?: { first?: string; second?: string; count?: number }) => {
      if (key === 'common.joinDot') {
        return `${values?.first} · ${values?.second}`;
      }

      return values?.count === undefined ? key : `${key}:${values.count}`;
    },
    i18n: { language: 'en-US', resolvedLanguage: 'en-US' },
  }),
}));
jest.mock('@/hooks/useTheme', () => ({ useTheme: () => require('@/theme').darkTheme }));
jest.mock('@/hooks/useSettings', () => ({
  useSettings: () => ({ intuitiveEatingMode: mockIntuitive }),
}));
jest.mock('@/hooks/useEnergyUnit', () => ({
  useEnergyUnit: () => ({
    formatEnergyWithUnit: (kcal: number) => `${kcal} kcal`,
    formatEnergy: (kcal: number) => `${kcal}`,
    unitLabel: 'kcal',
  }),
}));
jest.mock('@/hooks/useFormatAppNumber', () => ({
  useFormatAppNumber: () => ({ formatRoundedDecimal: (value: number) => `${value}` }),
}));
jest.mock('@/hooks/useDateFnsLocale', () => ({ useDateFnsLocale: () => undefined }));
jest.mock('@/hooks/useNutritionLogs', () => ({
  useNutritionLogs: () => ({
    logs: mockLogs,
    dailyNutrients: {
      byMealType: {
        breakfast: { calories: 310 },
        lunch: { calories: 0 },
        dinner: { calories: 0 },
        snack: { calories: 0 },
        other: { calories: 0 },
      },
    },
    isLoading: false,
  }),
}));
jest.mock('@/hooks/useStoredFoods', () => ({
  useStoredFoods:
    () =>
    ({ foodId }: { foodId?: string }) =>
      mockStoredFoods.get(foodId ?? ''),
}));
jest.mock('@/hooks/useNestedModalGuard', () => ({
  NestedModalScope: ({ children }: { children?: ReactNode }) => <>{children}</>,
  useCloseAfterNestedModals: (close: () => void) => ({ closeAfterNested: close }),
}));
jest.mock('@/context/SnackbarContext', () => ({
  useSnackbar: () => ({ showSnackbar: mockShowSnackbar }),
}));
jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));
jest.mock('@/components/ai/AiOutputNotice', () => ({ AiOutputNotice: () => null }));
jest.mock('platework/src/components/StatStrip', () => ({
  StatStrip: ({ items }: { items: { key: string; value: string }[] }) => (
    <div data-testid="day-totals">{items.map((item) => `${item.key}:${item.value}`).join(' ')}</div>
  ),
}));
jest.mock('platework/src/skin/SkinBox', () => ({
  SkinBox: ({ children }: { children?: ReactNode }) => <div data-testid="meal-row">{children}</div>,
}));
jest.mock('platework/src/components/FormFooter', () => ({
  FormFooter: ({
    label,
    onPress,
    loading,
  }: {
    label: string;
    onPress: () => void;
    loading?: boolean;
  }) => (
    <button disabled={loading} onClick={onPress} type="button">
      {label}
    </button>
  ),
}));
jest.mock('platework/src/components/MenuButton', () => ({
  MenuButton: ({ onPress }: { onPress?: () => void }) => (
    <button onClick={onPress} type="button">
      meal-menu
    </button>
  ),
}));
jest.mock('@/components/BottomPopUpMenu', () => ({
  BottomPopUpMenu: ({
    visible,
    onClose,
    items,
  }: {
    visible: boolean;
    onClose: () => void;
    items: { title: string; onPress: () => void }[];
  }) =>
    visible ? (
      <div>
        {items.map((item) => (
          <button
            key={item.title}
            onClick={() => {
              onClose();
              item.onPress();
            }}
            type="button"
          >
            {item.title}
          </button>
        ))}
      </div>
    ) : null,
}));
jest.mock('@/components/modals/DatePickerInput', () => ({
  DatePickerInput: ({ onPress }: { onPress: () => void }) => (
    <button onClick={onPress} type="button">
      pick-date
    </button>
  ),
}));
jest.mock('@/components/modals/DatePickerModal', () => ({
  DatePickerModal: ({
    visible,
    onDateSelect,
  }: {
    visible: boolean;
    onDateSelect: (date: Date) => void;
  }) =>
    visible ? (
      <button onClick={() => onDateSelect(new Date(2026, 0, 3))} type="button">
        select-third
      </button>
    ) : null,
}));
jest.mock('@/components/modals/DiscardChangesModal', () => ({
  DiscardChangesModal: ({ visible, onConfirm }: { visible: boolean; onConfirm: () => void }) =>
    visible ? (
      <button onClick={onConfirm} type="button">
        confirm-discard
      </button>
    ) : null,
}));
jest.mock('@/components/modals/FullScreenModal', () => ({
  FullScreenModal: ({
    onClose,
    children,
    footer,
  }: {
    onClose: () => void;
    children?: ReactNode;
    footer?: ReactNode;
  }) => (
    <div>
      <button onClick={onClose} type="button">
        close-day
      </button>
      {children}
      {footer}
    </div>
  ),
}));
jest.mock('@/components/modals/EditMealModal', () => ({
  EditMealModal: ({
    meal,
    time,
    onApply,
    onClose,
  }: {
    meal: import('@/utils/foodDayReview').FoodDayMeal;
    time: Date;
    onApply: (edited: unknown) => void;
    onClose: () => void;
  }) => (
    <div data-testid="meal-editor">
      <span data-testid="editor-grams">{meal.ingredients.map((row) => row.grams).join(',')}</span>
      <button
        onClick={() => {
          onApply({
            mealType: meal.mealType,
            mealName: meal.mealName === 'Chicken bowl' ? 'Chicken' : meal.mealName,
            time,
            ingredients: meal.ingredients.map((row) => ({ ...row, grams: row.grams + 10 })),
            changedRows: [0],
          });
          onClose();
        }}
        type="button"
      >
        editor-done
      </button>
    </div>
  ),
}));

const food = (name: string, grams: number) => ({
  name,
  kcal: 100,
  protein: 5,
  carbs: 10,
  fat: 2,
  grams,
});

const meals: FoodDayMeal[] = [
  { key: '0', mealType: 'breakfast', time: '08:15', ingredients: [food('Oats', 40)] },
  {
    key: '1',
    mealType: 'lunch',
    mealName: 'Chicken bowl',
    ingredients: [food('Chicken', 150), food('Rice', 200)],
  },
];

const initialDate = new Date(2026, 0, 2);
const onSave = jest.fn(async (_day: unknown) => undefined);
const onClose = jest.fn();

const renderDay = (day: FoodDayMeal[] = meals) =>
  render(
    <FoodDayReviewModal meals={day} initialDate={initialDate} onClose={onClose} onSave={onSave} />
  );

const rows = () => screen.getAllByTestId('meal-row');
const openMenu = (index: number) =>
  fireEvent.click(within(rows()[index]).getByRole('button', { name: 'meal-menu' }));
const save = async (count: number) => {
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: `food.dayReview.log:${count}` }));
  });
};

describe('FoodDayReviewModal', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockLogs = [];
    mockIntuitive = false;
    mockStoredFoods = new Map();
  });

  it('totals the day in one row', () => {
    renderDay();

    expect(screen.getByTestId('day-totals').textContent).toMatch(/^energy:300 protein:/);
  });

  it('shows no totals in intuitive eating mode', () => {
    mockIntuitive = true;
    renderDay();

    expect(screen.queryByTestId('day-totals')).toBeNull();
  });

  it('lists each meal with its type, time, name and foods', () => {
    renderDay();

    expect(rows()).toHaveLength(2);
    expect(rows()[0].textContent).toContain('food.meals.breakfast · 8:15 AM');
    expect(rows()[0].textContent).toContain('Oats');
    expect(rows()[0].textContent).toContain('meals.generateAI.foodCount:1 · 100 kcal');
    expect(rows()[1].textContent).toContain('food.meals.lunch · 1:00 PM');
    expect(rows()[1].textContent).toContain('Chicken bowl');
    expect(rows()[1].textContent).toContain('meals.generateAI.foodCount:2 · 200 kcal');
  });

  it('keeps an edit made to a meal after Done and reopening it', () => {
    renderDay();

    fireEvent.click(screen.getByText('Oats'));
    expect(screen.getByTestId('editor-grams').textContent).toBe('40');
    fireEvent.click(screen.getByRole('button', { name: 'editor-done' }));

    expect(screen.queryByTestId('meal-editor')).toBeNull();
    fireEvent.click(screen.getByText('Oats'));
    expect(screen.getByTestId('editor-grams').textContent).toBe('50');
  });

  it('preserves an updated mealName from EditMealModal', async () => {
    renderDay();

    fireEvent.click(screen.getByText('Chicken bowl'));
    fireEvent.click(screen.getByRole('button', { name: 'editor-done' }));
    await save(2);

    expect(onSave).toHaveBeenCalledWith(
      expect.objectContaining({
        meals: expect.arrayContaining([expect.objectContaining({ mealName: 'Chicken' })]),
      })
    );
  });

  it('opens a meal from its menu', () => {
    renderDay();

    openMenu(1);
    fireEvent.click(screen.getByRole('button', { name: 'common.edit' }));

    expect(screen.getByTestId('editor-grams').textContent).toBe('150,200');
  });

  it('removes a meal and brings it back with Undo, in its place', () => {
    renderDay();

    openMenu(0);
    fireEvent.click(screen.getByRole('button', { name: 'food.dayReview.removeMeal' }));

    expect(rows()).toHaveLength(1);
    expect(screen.getByRole('button', { name: 'food.dayReview.log:1' })).toBeTruthy();

    const [, , options] = mockShowSnackbar.mock.calls[0];
    act(() => options.onAction());

    expect(rows()).toHaveLength(2);
    expect(rows()[0].textContent).toContain('Oats');
  });

  it('offers no removal for the last meal', () => {
    renderDay([meals[0]]);

    openMenu(0);

    expect(screen.getByRole('button', { name: 'common.edit' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'food.dayReview.removeMeal' })).toBeNull();
  });

  it('notes a meal whose meal type already has food that day', () => {
    mockLogs = [{ type: 'breakfast' }];
    renderDay();

    expect(within(rows()[0]).getByText('food.dayReview.alreadyLogged')).toBeTruthy();
    expect(within(rows()[1]).queryByText('food.dayReview.alreadyLogged')).toBeNull();
  });

  it('saves all meals with the chosen date and their times, with the rows picked in each, and closes', async () => {
    renderDay();

    fireEvent.click(screen.getByText('Oats'));
    fireEvent.click(screen.getByRole('button', { name: 'editor-done' }));
    fireEvent.click(screen.getByRole('button', { name: 'pick-date' }));
    fireEvent.click(screen.getByRole('button', { name: 'select-third' }));
    await save(2);

    expect(onSave).toHaveBeenCalledWith({
      date: new Date(2026, 0, 3),
      meals: [
        {
          ingredients: [food('Oats', 50)],
          mealType: 'breakfast',
          mealName: 'Oats',
          consumedTime: new Date(2026, 0, 3, 8, 15),
          changedRows: [0],
        },
        {
          ingredients: meals[1].ingredients,
          mealType: 'lunch',
          mealName: 'Chicken bowl',
          consumedTime: new Date(2026, 0, 3, 13, 0),
          changedRows: undefined,
        },
      ],
    });
    expect(onClose).toHaveBeenCalled();
  });

  it('saves an unnamed meal under the names its row shows', async () => {
    mockStoredFoods = new Map([['f1', { name: 'Arborio rice' }]]);
    renderDay([
      {
        key: '0',
        mealType: 'lunch',
        ingredients: [{ ...food('Rice', 200), foodId: 'f1' }, food('Chicken', 150)],
      },
    ]);

    expect(rows()[0].textContent).toContain('Arborio rice, Chicken');
    await save(1);

    expect(onSave).toHaveBeenCalledWith(
      expect.objectContaining({
        meals: [expect.objectContaining({ mealName: 'Arborio rice, Chicken' })],
      })
    );
  });

  it('keeps the list open when saving fails', async () => {
    const failure = new Error('disk full');
    onSave.mockRejectedValueOnce(failure);
    renderDay();

    await save(2);

    await waitFor(() =>
      expect(handleError).toHaveBeenCalledWith(failure, 'FoodDayReviewModal.save', {
        snackbarMessage: 'food.externalLog.review.logError',
      })
    );
    expect(rows()).toHaveLength(2);
    expect(onClose).not.toHaveBeenCalled();
  });

  it('asks before discarding changes, and closes at once without any', () => {
    renderDay();

    fireEvent.click(screen.getByRole('button', { name: 'close-day' }));
    expect(onClose).toHaveBeenCalledTimes(1);

    onClose.mockClear();
    openMenu(0);
    fireEvent.click(screen.getByRole('button', { name: 'food.dayReview.removeMeal' }));
    fireEvent.click(screen.getByRole('button', { name: 'close-day' }));

    expect(onClose).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'confirm-discard' }));
    expect(onClose).toHaveBeenCalled();
  });

  it('closes at once after a removal is undone', () => {
    renderDay();
    openMenu(0);
    fireEvent.click(screen.getByRole('button', { name: 'food.dayReview.removeMeal' }));
    act(() => mockShowSnackbar.mock.calls[0][2].onAction());
    fireEvent.click(screen.getByRole('button', { name: 'close-day' }));
    expect(onClose).toHaveBeenCalled();
  });
});
