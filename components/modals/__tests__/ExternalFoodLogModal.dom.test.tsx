import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';

import { ExternalFoodLogModal } from '@/components/modals/ExternalFoodLogModal';
import { readExternalFoodLog } from '@/services/externalFoodLog';
import { logTrackedMeal } from '@/services/trackedMealLogging';
import * as logPlan from '@/utils/aiFoodLog/logPlan';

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
jest.mock('@/components/modals/LogMealModal', () => ({
  LogMealModal: ({
    visible,
    meal,
    initialMealType,
    onLogMeal,
  }: {
    visible: boolean;
    meal: { name: string; type: string };
    initialMealType: string;
    onLogMeal: (data: {
      ingredients: unknown[];
      date: Date;
      mealType: string;
      portionGrams: number;
      time: Date;
    }) => Promise<void>;
  }) =>
    visible ? (
      <div
        data-meal-name={meal.name}
        data-meal-type={meal.type}
        data-initial-meal-type={initialMealType}
        data-testid="log-meal-modal"
      >
        <button
          onClick={() =>
            void onLogMeal({
              ingredients: [],
              date: new Date('2026-01-01'),
              mealType: initialMealType,
              portionGrams: 100,
              time: new Date('2026-01-01T12:00:00Z'),
            })
          }
          type="button"
        >
          confirm-log
        </button>
      </div>
    ) : null,
}));

describe('ExternalFoodLogModal', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('uses fallback meal name instead of a fabricated snack mealType when mealName and dish names are empty', async () => {
    jest.spyOn(logPlan, 'mealNameFromFoods').mockReturnValueOnce(undefined);
    (readExternalFoodLog as jest.Mock).mockResolvedValueOnce({
      ok: true,
      log: { mealName: undefined, mealType: undefined },
      ingredients: [
        {
          name: 'Oats',
          kcal: 150,
          protein: 5,
          carbs: 27,
          fat: 3,
          fiber: 4,
          grams: 40,
          hasOwnMacros: true,
        },
        {
          name: 'Milk',
          kcal: 100,
          protein: 8,
          carbs: 12,
          fat: 2,
          fiber: 0,
          grams: 200,
          hasOwnMacros: true,
        },
      ],
      skippedFoods: 0,
      unresolvedNames: [],
    });

    render(<ExternalFoodLogModal visible onClose={jest.fn()} logDate={new Date('2026-01-01')} />);

    await act(async () => {
      fireEvent.click(screen.getByText('submit-paste'));
    });

    const review = await screen.findByTestId('log-meal-modal');
    expect(review.getAttribute('data-meal-name')).toBe('meals.customMeal');
    expect(review.getAttribute('data-meal-type')).toBe('meals.customMeal');
    expect(review.getAttribute('data-initial-meal-type')).toBe('lunch');
  });

  it('passes resolved meal name, mealType, and logs through logTrackedMeal', async () => {
    (readExternalFoodLog as jest.Mock).mockResolvedValueOnce({
      ok: true,
      log: { mealName: 'Post-workout bowl', mealType: 'dinner' },
      ingredients: [
        {
          name: 'Rice',
          kcal: 200,
          protein: 4,
          carbs: 44,
          fat: 0.5,
          fiber: 1,
          grams: 150,
          hasOwnMacros: true,
        },
        {
          name: 'Chicken',
          kcal: 220,
          protein: 40,
          carbs: 0,
          fat: 5,
          fiber: 0,
          grams: 140,
          hasOwnMacros: true,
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
      expect(logTrackedMeal).toHaveBeenCalledWith(
        expect.objectContaining({
          mealName: 'Post-workout bowl',
          mealType: 'dinner',
        })
      );
    });
    expect(onLogged).toHaveBeenCalled();
    expect(onClose).toHaveBeenCalled();
  });
});
