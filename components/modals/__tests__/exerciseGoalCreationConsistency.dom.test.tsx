import { fireEvent, render, screen } from '@testing-library/react';

import ExerciseGoalCreationModal from '@/components/modals/ExerciseGoalCreationModal';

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
jest.mock('@/hooks/useSettings', () => ({ useSettings: () => ({ units: 'metric' }) }));
jest.mock('@/hooks/useFormatAppNumber', () => ({
  useFormatAppNumber: () => ({
    locale: 'en-US',
    formatRoundedDecimal: (value: number) => String(value),
  }),
}));
jest.mock('@/database/services/UserMetricService', () => ({
  UserMetricService: { getUserBodyWeightKgForVolume: jest.fn().mockResolvedValue(null) },
}));
jest.mock('@/database/services/UserService', () => ({
  UserService: { getCurrentUser: jest.fn().mockResolvedValue(null) },
}));
jest.mock('@/database/services/WorkoutAnalytics', () => ({
  WorkoutAnalytics: {
    getProgressiveOverloadData: jest.fn().mockResolvedValue([]),
    getRecentFirstSetAverage1RM: jest.fn().mockResolvedValue(null),
  },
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
jest.mock('platework/src/components/IconBadge', () => ({ IconBadge: () => null }));
jest.mock('platework/src/components/StepperInlineInput', () => ({
  StepperInlineInput: ({ label }: { label: string }) => <div>{label}</div>,
}));
jest.mock('@/components/modals/GoalOptionItem', () => ({
  GoalOptionItem: ({ title, onPress }: { title: string; onPress: () => void }) => (
    <button onClick={onPress}>{title}</button>
  ),
}));
jest.mock('@/utils/exerciseGoalProjection', () => ({
  estimateConservativeTargetDate: () => null,
  projectGoal: () => null,
}));
jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));
jest.mock('@/utils/inBackground', () => ({ inBackground: jest.fn() }));
jest.mock('@/components/cards/SelectedExerciseCard', () => ({ SelectedExerciseCard: () => null }));
jest.mock('@/components/modals/exercisePicker/useExercisePicker', () => ({
  useExercisePicker: () => ({ exercises: [] }),
}));
jest.mock('@/components/modals/exercisePicker/ExercisePickerList', () => ({
  ExercisePickerList: () => 'exercise-picker-list',
}));
jest.mock('@/components/modals/exercisePicker/ExercisePickerCreate', () => ({
  ExercisePickerCreate: () => null,
}));
jest.mock('@/components/modals/FullScreenModal', () => ({
  FullScreenModal: ({
    visible,
    children,
    footer,
    modals,
    renderScroller,
  }: {
    renderScroller?: (scroller: object) => React.ReactNode;
    visible: boolean;
    children?: React.ReactNode;
    footer: React.ReactNode;
    modals?: React.ReactNode;
  }) =>
    visible ? (
      <div>
        {renderScroller?.({})}
        {children}
        {footer}
        {modals}
      </div>
    ) : null,
}));
jest.mock('@/components/modals/DatePickerModal', () => ({ DatePickerModal: () => null }));
jest.mock('@/components/modals/DatePickerInput', () => ({ DatePickerInput: () => null }));

const CONSISTENCY_TITLE = 'exerciseGoals.goalTypes.consistency';
const ONE_REP_MAX_TITLE = 'exerciseGoals.goalTypes.1rm';

function renderModal(onSave: jest.Mock) {
  return render(<ExerciseGoalCreationModal visible onClose={jest.fn()} onSave={onSave} />);
}

describe('ExerciseGoalCreationModal consistency goals', () => {
  it('goes from the type step straight to the sessions target without an exercise picker', () => {
    renderModal(jest.fn());

    fireEvent.click(screen.getByText(CONSISTENCY_TITLE));

    expect(screen.queryByText('exercise-picker-list')).toBeNull();
    expect(screen.getByText('exerciseGoals.creation.sessionsPerWeek')).toBeTruthy();
  });

  it('saves a consistency goal with no exercise', async () => {
    const onSave = jest.fn();
    renderModal(onSave);

    fireEvent.click(screen.getByText(CONSISTENCY_TITLE));
    fireEvent.click(screen.getByText('common.next'));
    fireEvent.click(screen.getByText('exerciseGoals.creation.save'));

    expect(onSave).toHaveBeenCalledTimes(1);
    const saved = onSave.mock.calls[0][0];
    expect(saved.goalType).toBe('consistency');
    expect(saved.exerciseId).toBeUndefined();
    expect(saved.exerciseNameSnapshot).toBeUndefined();
  });

  it('returns from the sessions target to the type step without an exercise picker', () => {
    renderModal(jest.fn());

    fireEvent.click(screen.getByText(CONSISTENCY_TITLE));
    fireEvent.click(screen.getByText('common.back'));

    expect(screen.queryByText('exercise-picker-list')).toBeNull();
    expect(screen.getByText(ONE_REP_MAX_TITLE)).toBeTruthy();
  });

  it('keeps the exercise step for a 1RM goal', () => {
    renderModal(jest.fn());

    fireEvent.click(screen.getByText(ONE_REP_MAX_TITLE));

    expect(screen.getByText('exercise-picker-list')).toBeTruthy();
  });
});
