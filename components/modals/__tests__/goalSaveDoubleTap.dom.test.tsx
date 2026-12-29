import { act, fireEvent, render, screen } from '@testing-library/react';

import GoalsManagementModal from '@/components/modals/GoalsManagementModal';
import { ExerciseGoalService } from '@/database/services/ExerciseGoalService';

const EXERCISE_GOAL_PAYLOAD = { goalType: '1rm', exerciseId: 'bench', targetWeight: 100 };

jest.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string) => key,
    i18n: { resolvedLanguage: 'en-US', language: 'en-US' },
  }),
}));
jest.mock('@/hooks/useTheme', () => {
  const anyValue: unknown = new Proxy(function () {}, {
    get: (_target, key) => (key === Symbol.toPrimitive ? () => 0 : anyValue),
  });
  return { useTheme: () => anyValue };
});
jest.mock('@/hooks/useSettings', () => ({
  useSettings: () => ({
    units: 'metric',
    disableMinimumCalories: false,
    useBfForCalculations: false,
  }),
}));
jest.mock('@/hooks/useConfettiTrigger', () => ({
  useConfettiTrigger: () => ({ triggerConfetti: jest.fn(), showConfetti: false }),
}));
jest.mock('@/hooks/useDefaultNutritionGoals', () => ({
  useDefaultNutritionGoals: () => ({
    defaults: undefined,
    planData: undefined,
    needsBodyData: false,
  }),
}));
jest.mock('@/hooks/useNutritionGoalHistory', () => ({
  useNutritionGoalHistory: () => ({ current: undefined }),
}));
jest.mock('@/database/services/ExerciseGoalService', () => ({
  ExerciseGoalService: { saveGoal: jest.fn() },
}));
jest.mock('@/database/services/NutritionGoalService', () => ({
  NutritionGoalService: {},
}));
jest.mock('@/utils/dynamicNutritionTarget', () => ({
  resolveDynamicGoalPreview: jest.fn(),
  resolveGoalTrajectoryCalories: jest.fn(),
}));
jest.mock('@/utils/calendarDate', () => ({ localDayStartMs: () => 0 }));
jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));
jest.mock('@/utils/snackbarService', () => ({ showSnackbar: jest.fn() }));
jest.mock('platework/src/components/ScrollableChipRow', () => ({ ScrollableChipRow: () => null }));
jest.mock('platework/src/components/HeaderCreateButton', () => ({
  HeaderCreateButton: () => null,
}));
jest.mock('@/components/modals/ConfirmationModal', () => ({ ConfirmationModal: () => null }));
jest.mock('@/components/modals/GoalCreationMethodModal', () => ({
  GoalCreationMethodModal: () => null,
}));
jest.mock('@/components/modals/GoalWizardModal', () => ({ GoalWizardModal: () => null }));
jest.mock('@/components/modals/NutritionGoalsModal', () => ({ NutritionGoalsModal: () => null }));
jest.mock('@/components/modals/NutritionGoalsTabContent', () => ({
  NutritionGoalsTabContent: () => null,
}));
jest.mock('@/components/modals/FitnessGoalsTabContent', () => ({
  FitnessGoalsTabContent: ({ visible, onNewGoal }: { visible: boolean; onNewGoal: () => void }) =>
    visible ? <button onClick={onNewGoal}>new-fitness-goal</button> : null,
}));
jest.mock('@/components/modals/FullScreenModal', () => ({
  FullScreenModal: ({ visible, children }: { visible: boolean; children: React.ReactNode }) =>
    visible ? <div>{children}</div> : null,
}));
jest.mock('@/components/modals/ExerciseGoalCreationModal', () => ({
  __esModule: true,
  default: ({ visible, onSave }: { visible: boolean; onSave: (data: unknown) => void }) =>
    visible ? (
      <button onClick={() => onSave({ goalType: '1rm', exerciseId: 'bench', targetWeight: 100 })}>
        save-exercise-goal
      </button>
    ) : null,
}));

const mockedSaveGoal = ExerciseGoalService.saveGoal as jest.Mock;

function openExerciseGoalSave() {
  render(<GoalsManagementModal visible onClose={jest.fn()} tab="fitness" />);
  fireEvent.click(screen.getByText('goalsManagement.fitnessAndExerciseTab'));
  fireEvent.click(screen.getByText('new-fitness-goal'));
  return screen.getByText('save-exercise-goal');
}

describe('GoalsManagementModal exercise goal Save', () => {
  beforeEach(() => {
    mockedSaveGoal.mockReset();
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('calls the service once for a single press', async () => {
    mockedSaveGoal.mockResolvedValue({ id: 'goal-1' });
    const save = openExerciseGoalSave();

    await act(async () => {
      fireEvent.click(save);
    });

    expect(mockedSaveGoal).toHaveBeenCalledTimes(1);
    expect(mockedSaveGoal).toHaveBeenCalledWith(EXERCISE_GOAL_PAYLOAD);
  });

  it('creates one goal when Save is tapped twice before the first save resolves', async () => {
    let resolveSave: (value: unknown) => void = () => undefined;
    mockedSaveGoal.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveSave = resolve;
        })
    );
    const save = openExerciseGoalSave();

    fireEvent.click(save);
    fireEvent.click(save);

    await act(async () => {
      resolveSave({ id: 'goal-1' });
    });

    expect(mockedSaveGoal).toHaveBeenCalledTimes(1);
  });

  it('accepts a new save after the first one fails', async () => {
    mockedSaveGoal.mockRejectedValueOnce(new Error('write failed'));
    mockedSaveGoal.mockResolvedValueOnce({ id: 'goal-2' });
    const save = openExerciseGoalSave();

    await act(async () => {
      fireEvent.click(save);
    });
    expect(mockedSaveGoal).toHaveBeenCalledTimes(1);

    await act(async () => {
      fireEvent.click(save);
    });
    expect(mockedSaveGoal).toHaveBeenCalledTimes(2);
  });
});
