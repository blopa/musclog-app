import { fireEvent, render, screen } from '@testing-library/react';

import { PlanReview } from '@/components/planReview/PlanReview';
import type { ReviewWorkout } from '@/utils/planReview/model';

jest.mock('lucide-react-native', () => ({ ChevronRight: () => null, Dumbbell: () => null }));
jest.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
jest.mock('@/lang/lang', () => ({ __esModule: true, default: { t: (key: string) => key } }));
jest.mock('@/hooks/useTheme', () => ({ useTheme: () => require('@/theme').darkTheme }));
jest.mock('@/hooks/useFormatAppNumber', () => ({
  useFormatAppNumber: () => ({
    formatInteger: (value: number) => String(value),
    formatDecimal: (value: number) => String(value),
  }),
}));
jest.mock('@/hooks/useExerciseUserSettings', () => ({
  useExerciseUserSettings: () => ({ unitsFor: () => 'metric' }),
}));
jest.mock('@/database/database-instance', () => ({ database: { get: jest.fn() } }));
jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));
jest.mock('@/components/planReview/PlanReviewAddModal', () => ({
  PlanReviewAddModal: ({ onClose }: { onClose: () => void }) => (
    <button onClick={onClose}>close picker</button>
  ),
}));
jest.mock('@/components/theme/ListAddButton', () => ({
  ListAddButton: ({ label, onPress }: { label: string; onPress: () => void }) => (
    <button onClick={onPress}>{label}</button>
  ),
}));
jest.mock('@/components/theme/Button', () => ({
  Button: ({ label, onPress }: { label: string; onPress: () => void }) => (
    <button onClick={onPress}>{label}</button>
  ),
}));
jest.mock('@/components/modals/EditTemplateExerciseModal', () => ({
  EditTemplateExerciseModal: ({
    exerciseName,
    onRemove,
  }: {
    exerciseName: string;
    onRemove: () => void;
  }) => (
    <div>
      <span>editing {exerciseName}</span>
      <button onClick={onRemove}>remove</button>
    </div>
  ),
}));

const workouts: ReviewWorkout[] = [
  {
    name: 'Push day',
    exercises: [
      {
        exerciseId: 'bench',
        name: 'Bench Press',
        isBodyweight: false,
        sets: [{ reps: 8, weight: 60 }],
      },
      { exerciseId: 'dip', name: 'Dip', isBodyweight: true, sets: [{ reps: 10, weight: 0 }] },
    ],
  },
];

describe('PlanReview', () => {
  it('opens the tapped exercise and removes it by position', () => {
    const onEdit = jest.fn();
    render(<PlanReview workouts={workouts} onEdit={onEdit} onAdd={jest.fn()} />);

    expect(screen.getByText('workouts.planReview.tapHint')).toBeTruthy();
    fireEvent.click(screen.getByText('Dip'));
    expect(screen.getByText('editing Dip')).toBeTruthy();
    fireEvent.click(screen.getByText('remove'));

    expect(onEdit).toHaveBeenCalledWith({ workout: 0, exercise: 1 }, null);
    expect(screen.queryByText('editing Dip')).toBeNull();
  });

  it('cannot be edited once read only', () => {
    render(<PlanReview readOnly workouts={workouts} onEdit={jest.fn()} onAdd={jest.fn()} />);

    expect(screen.queryByText('workouts.planReview.tapHint')).toBeNull();
    fireEvent.click(screen.getByText('Dip'));
    expect(screen.queryByText('editing Dip')).toBeNull();
  });

  it('offers to rebuild an empty plan without an exercise editing hint', () => {
    render(<PlanReview workouts={[]} onEdit={jest.fn()} onAdd={jest.fn()} />);

    expect(screen.queryByText('workouts.planReview.tapHint')).toBeNull();
    expect(screen.getByText('workouts.planReview.emptyTitle')).toBeTruthy();
    fireEvent.click(screen.getByText('workouts.planReview.addWorkout'));
    expect(screen.getByText('close picker')).toBeTruthy();
  });

  it('offers an exercise picker on each workout', () => {
    render(<PlanReview workouts={workouts} onEdit={jest.fn()} onAdd={jest.fn()} />);

    fireEvent.click(screen.getByText('workouts.planReview.addExercise'));
    expect(screen.getByText('close picker')).toBeTruthy();
  });

  it('shows zero sets for an imported exercise without set rows', () => {
    const emptySets = [{ ...workouts[0], exercises: [{ ...workouts[0].exercises[0], sets: [] }] }];
    render(<PlanReview workouts={emptySets} onEdit={jest.fn()} onAdd={jest.fn()} />);

    expect(screen.getByText('workouts.planReview.setCount')).toBeTruthy();
  });
});
