import { fireEvent, render, screen, waitFor } from '@testing-library/react';

import { PlanReviewAddModal } from '@/components/planReview/PlanReviewAddModal';

const exercise = { id: 'bench', name: 'Bench press' };
const mockFind = jest.fn(async () => exercise);

jest.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
jest.mock('@/database/database-instance', () => ({
  database: { get: () => ({ find: mockFind }) },
}));
jest.mock('@/components/modals/FullScreenModal', () => ({
  FullScreenModal: ({
    footer,
    modals,
    renderScroller,
  }: {
    footer: React.ReactNode;
    modals?: React.ReactNode;
    renderScroller?: (scroller: object) => React.ReactNode;
  }) => (
    <div>
      {renderScroller?.({})}
      {footer}
      {modals}
    </div>
  ),
}));
jest.mock('@/components/modals/DiscardChangesModal', () => ({ DiscardChangesModal: () => null }));
jest.mock('@/hooks/useDiscardGuard', () => ({
  useDiscardGuard: ({ onDiscard }: { onDiscard: () => void }) => ({
    requestClose: onDiscard,
    confirmationProps: { visible: false, onClose: jest.fn(), onConfirm: onDiscard },
  }),
}));
jest.mock('@/hooks/useNestedModalGuard', () => ({
  useCloseAfterNestedModals: (onClose: () => void) => ({ closeAfterNested: onClose }),
  NestedModalScope: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));
jest.mock('@/components/modals/exercisePicker/useExercisePicker', () => ({
  useExercisePicker: () => ({}),
}));
jest.mock('@/components/modals/exercisePicker/ExercisePickerList', () => ({
  ExercisePickerList: ({
    intro,
    onSelect,
  }: {
    intro?: React.ReactNode;
    onSelect: (id: string) => void;
  }) => (
    <div>
      {intro}
      <button onClick={() => onSelect('bench')}>Bench press</button>
    </div>
  ),
}));
jest.mock('@/components/modals/exercisePicker/ExercisePickerCreate', () => ({
  ExercisePickerCreate: () => null,
}));
jest.mock('platework/src/components/FormFooter', () => ({
  FormFooter: ({
    label,
    disabled,
    onPress,
  }: {
    label: string;
    disabled: boolean;
    onPress: () => void;
  }) => (
    <button disabled={disabled} onClick={onPress}>
      {label}
    </button>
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
  }) => (
    <label>
      {label}
      <input value={value} onChange={(event) => onChangeText(event.target.value)} />
    </label>
  ),
}));
jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));

describe('PlanReviewAddModal', () => {
  it('requires a workout name and an exercise before adding both together', async () => {
    const onAdd = jest.fn();
    const onClose = jest.fn();
    render(
      <PlanReviewAddModal workoutIndex={null} defaultName="Day 2" onAdd={onAdd} onClose={onClose} />
    );

    const add = screen.getByRole('button', { name: 'workouts.planReview.addWorkout' });
    expect(add).toHaveProperty('disabled', true);
    fireEvent.click(screen.getByText('Bench press'));
    fireEvent.change(screen.getByLabelText('createWorkout.workoutTitle'), {
      target: { value: '  ' },
    });
    expect(add).toHaveProperty('disabled', true);
    fireEvent.change(screen.getByLabelText('createWorkout.workoutTitle'), {
      target: { value: '  Pull day  ' },
    });
    fireEvent.click(add);

    await waitFor(() => expect(onAdd).toHaveBeenCalledWith({ name: 'Pull day' }, exercise));
    expect(onClose).toHaveBeenCalled();
  });

  it('adds a selected exercise to the selected workout', async () => {
    const onAdd = jest.fn();
    render(
      <PlanReviewAddModal workoutIndex={2} defaultName="Day 4" onAdd={onAdd} onClose={jest.fn()} />
    );

    fireEvent.click(screen.getByText('Bench press'));
    fireEvent.click(screen.getByRole('button', { name: 'workouts.planReview.addExercise' }));
    await waitFor(() => expect(onAdd).toHaveBeenCalledWith({ workout: 2 }, exercise));
  });
});
