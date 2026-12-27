import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';

import { ExternalFoodLogModal } from '@/components/modals/ExternalFoodLogModal';
import { readExternalFoodLog } from '@/services/externalFoodLog';
import { logTrackedMeal, logTrackedMeals } from '@/services/trackedMealLogging';

const mockShowSnackbar = jest.fn();

jest.mock('@/lang/lang', () => ({
  __esModule: true,
  default: { t: (key: string) => key, language: 'en-US', resolvedLanguage: 'en-US' },
  DEFAULT_LANG: 'en-US',
}));
jest.mock('expo-clipboard', () => ({ setStringAsync: jest.fn() }));
jest.mock('@/utils/pickTextFile', () => ({ pickTextFile: jest.fn() }));
jest.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string) => key,
    i18n: { language: 'en-US', resolvedLanguage: 'en-US' },
  }),
}));
jest.mock('@/hooks/useTheme', () => ({ useTheme: () => require('@/theme').darkTheme }));
jest.mock('@/context/SnackbarContext', () => ({
  useSnackbar: () => ({ showSnackbar: mockShowSnackbar }),
}));
jest.mock('@/hooks/useNestedModalGuard', () => ({
  NestedModalScope: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
  useCloseAfterNestedModals: (close: () => void) => ({ closeAfterNested: close }),
}));
jest.mock('@/services/externalFoodLog', () => ({
  loadFoodLogInstructions: jest.fn(async () => 'instructions'),
  readExternalFoodLog: jest.fn(),
}));
jest.mock('@/services/trackedMealLogging', () => ({
  logTrackedMeal: jest.fn(async () => undefined),
  logTrackedMeals: jest.fn(async () => undefined),
}));
jest.mock('@/components/modals/FoodDayReviewModal', () => ({
  FoodDayReviewModal: ({
    meals,
    initialDate,
    onSave,
  }: {
    meals: { mealType: string; mealName?: string; time?: string; ingredients: unknown[] }[];
    initialDate: Date;
    onSave: (day: { date: Date; meals: unknown[] }) => Promise<void>;
  }) => (
    <div data-testid="day-review-modal">
      <span data-testid="day-meals">
        {meals.map((meal) => `${meal.mealType}|${meal.mealName}|${meal.time}`).join(';')}
      </span>
      <button
        onClick={() => void onSave({ date: initialDate, meals: [{ mealType: 'breakfast' }] })}
        type="button"
      >
        confirm-day
      </button>
    </div>
  ),
}));
jest.mock('@/utils/defaultMealType', () => ({
  defaultMealType: jest.fn(() => 'lunch'),
}));
jest.mock('@/utils/feedbackHaptics', () => ({ confirmHaptic: jest.fn() }));
jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));
jest.mock('@/components/externalAssistant/ExternalAssistantHandoff', () => ({
  ExternalAssistantHandoff: ({
    handoff,
  }: {
    handoff: { pasteSheetProps: { onSubmit: (text: string) => Promise<void> } };
  }) => (
    <button onClick={() => void handoff.pasteSheetProps.onSubmit('{}')} type="button">
      submit-paste
    </button>
  ),
}));
jest.mock('@/components/aiOnboarding/PasteJsonSheet', () => ({
  PasteJsonSheet: () => null,
}));
jest.mock('@/components/modals/FullScreenModal', () => ({
  FullScreenModal: ({ visible, children }: { visible: boolean; children?: React.ReactNode }) =>
    visible ? <div>{children}</div> : null,
}));
let lastOnSubmit: ((meal: unknown) => Promise<void>) | null = null;
jest.mock('@/components/modals/LogMealModal', () => ({
  LogMealModal: ({
    mealName,
    initialMealType,
    initialTime,
    ingredients,
    onSubmit,
  }: {
    ingredients: { name: string }[];
    mealName?: string;
    initialMealType: string;
    initialTime?: Date;
    onSubmit: (meal: unknown) => Promise<void>;
  }) => {
    lastOnSubmit = onSubmit;

    return (
      <div
        data-meal-name={mealName ?? ''}
        data-initial-meal-type={initialMealType}
        data-initial-time={
          initialTime ? `${initialTime.getHours()}:${initialTime.getMinutes()}` : ''
        }
        data-testid="log-meal-modal"
      >
        <button
          onClick={() =>
            void onSubmit({
              ingredients,
              changedRows: [0],
              mealName,
              date: new Date('2026-01-01'),
              mealType: initialMealType,
              consumedTime: new Date('2026-01-01T12:00:00Z'),
            })
          }
          type="button"
        >
          confirm-log
        </button>
      </div>
    );
  },
}));

describe('ExternalFoodLogModal', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('reads the file for the meal type the sheet was opened with, else the likely one', async () => {
    (readExternalFoodLog as jest.Mock).mockResolvedValue({ ok: false, error: 'noFoods' });
    const read = async (initialMealType?: 'dinner') => {
      const view = render(
        <ExternalFoodLogModal
          visible
          onClose={jest.fn()}
          logDate={new Date('2026-01-01')}
          initialMealType={initialMealType}
        />
      );
      await act(async () => {
        fireEvent.click(screen.getByText('submit-paste'));
      });
      view.unmount();
    };

    await read();
    await read('dinner');

    expect(readExternalFoodLog).toHaveBeenNthCalledWith(1, '{}', 'lunch');
    expect(readExternalFoodLog).toHaveBeenNthCalledWith(2, '{}', 'dinner');
  });

  it('passes resolved meal name, mealType, and logs through logTrackedMeals', async () => {
    (readExternalFoodLog as jest.Mock).mockResolvedValueOnce({
      ok: true,
      meals: [
        {
          mealName: 'Post-workout bowl',
          mealType: 'dinner',
          ingredients: [
            {
              name: 'Rice',
              kcal: 200,
              protein: 4,
              carbs: 44,
              fat: 0.5,
              fiber: 1,
              grams: 150,
            },
            {
              name: 'Chicken',
              kcal: 220,
              protein: 40,
              carbs: 0,
              fat: 5,
              fiber: 0,
              grams: 140,
            },
          ],
        },
      ],
      skippedFoods: 0,
      unresolvedNames: [],
    });

    const onLogged = jest.fn();
    const onClose = jest.fn();
    render(
      <ExternalFoodLogModal
        visible
        onClose={onClose}
        logDate={new Date('2026-01-01')}
        onLogged={onLogged}
      />
    );

    await act(async () => {
      fireEvent.click(screen.getByText('submit-paste'));
    });

    const review = await screen.findByTestId('log-meal-modal');
    expect(review.getAttribute('data-meal-name')).toBe('Post-workout bowl');
    expect(review.getAttribute('data-initial-meal-type')).toBe('dinner');

    await act(async () => {
      fireEvent.click(screen.getByText('confirm-log'));
    });

    await waitFor(() => {
      expect(logTrackedMeals).toHaveBeenCalledWith(new Date('2026-01-01'), [
        expect.objectContaining({
          mealName: 'Post-workout bowl',
          mealType: 'dinner',
          changedRows: [0],
          consumedTime: new Date('2026-01-01T12:00:00Z'),
        }),
      ]);
      expect(logTrackedMeal).not.toHaveBeenCalled();
    });
    expect(onLogged).toHaveBeenCalled();
    expect(onClose).toHaveBeenCalled();
  });

  const rice = {
    name: 'Rice',
    kcal: 200,
    protein: 4,
    carbs: 44,
    fat: 0.5,
    fiber: 1,
    grams: 150,
  };

  const submit = async (meals: unknown[], onLogged = jest.fn(), onClose = jest.fn()) => {
    (readExternalFoodLog as jest.Mock).mockResolvedValueOnce({
      ok: true,
      meals,
      skippedFoods: 0,
      unresolvedNames: [],
    });
    render(
      <ExternalFoodLogModal
        visible
        onClose={onClose}
        logDate={new Date(2026, 0, 1)}
        onLogged={onLogged}
      />
    );

    await act(async () => {
      fireEvent.click(screen.getByText('submit-paste'));
    });
  };

  it('prefills the single review with the stated time', async () => {
    await submit([{ mealType: 'breakfast', time: '07:45', ingredients: [rice] }]);

    const review = await screen.findByTestId('log-meal-modal');
    expect(review.getAttribute('data-initial-time')).toBe('7:45');
    expect(review.getAttribute('data-initial-meal-type')).toBe('breakfast');
    expect(screen.queryByTestId('day-review-modal')).toBeNull();
  });

  it('opens the day review for several meals, with its meals as they were read', async () => {
    await submit([
      { key: '0', mealType: 'breakfast', time: '07:45', ingredients: [rice] },
      { key: '1', mealType: 'dinner', mealName: 'Supper', ingredients: [rice] },
      { key: '2', mealType: 'other', ingredients: [rice] },
    ]);

    expect(await screen.findByTestId('day-review-modal')).toBeTruthy();
    expect(screen.queryByTestId('log-meal-modal')).toBeNull();
    expect(screen.getByTestId('day-meals').textContent).toBe(
      'breakfast|undefined|07:45;dinner|Supper|undefined;other|undefined|undefined'
    );
  });

  it('logs a saved day through logTrackedMeals and closes', async () => {
    const onLogged = jest.fn();
    const onClose = jest.fn();
    await submit([{ ingredients: [rice] }, { ingredients: [rice] }], onLogged, onClose);

    await act(async () => {
      fireEvent.click(screen.getByText('confirm-day'));
    });

    expect(logTrackedMeals).toHaveBeenCalledWith(new Date(2026, 0, 1), [{ mealType: 'breakfast' }]);
    expect(logTrackedMeal).not.toHaveBeenCalled();
    expect(onLogged).toHaveBeenCalled();
    expect(onClose).toHaveBeenCalled();
  });

  it('does not double-toast when single-meal logging rejects', async () => {
    (logTrackedMeals as jest.Mock).mockRejectedValueOnce(new Error('db write failed'));
    const onLogged = jest.fn();
    const onClose = jest.fn();
    await submit([{ ingredients: [rice] }], onLogged, onClose);

    await expect(
      lastOnSubmit?.({
        ingredients: [rice],
        mealType: 'lunch',
        date: new Date(2026, 0, 1),
      })
    ).rejects.toThrow('db write failed');

    expect(mockShowSnackbar).not.toHaveBeenCalled();
    expect(onLogged).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
  });
});
