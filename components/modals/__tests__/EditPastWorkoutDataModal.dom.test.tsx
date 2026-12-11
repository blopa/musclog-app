import { fireEvent, render, screen, waitFor } from '@testing-library/react';

import EditPastWorkoutDataModal from '@/components/modals/EditPastWorkoutDataModal';

jest.mock('@/lang/lang', () => ({
  __esModule: true,
  default: { t: (key: string) => key, language: 'en-US', resolvedLanguage: 'en-US' },
}));
jest.mock('react-i18next', () => {
  const value = { t: (key: string) => key, i18n: { language: 'en-US' } };
  return { useTranslation: () => value };
});
jest.mock('@/hooks/useTheme', () => ({ useTheme: () => require('@/theme').darkTheme }));
jest.mock('@/hooks/useExerciseUserSettings', () => ({
  useExerciseUserSettings: () => ({ unitsFor: () => 'metric' }),
}));
jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));
jest.mock('react-native-reanimated', () => {
  const { View } = require('react-native');
  const layout = { springify: () => layout, damping: () => layout, stiffness: () => layout };
  return { __esModule: true, default: { View }, LinearTransition: layout };
});
jest.mock('@/components/cards/GenericCard', () => ({
  GenericCard: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
}));
jest.mock('@/components/theme/DashedButton', () => ({ __esModule: true, default: () => null }));
jest.mock('@/components/theme/NewNumericalInput', () => ({
  __esModule: true,
  default: () => null,
}));
jest.mock('@/components/modals/FullScreenModal', () => ({
  FullScreenModal: ({
    children,
    footer,
    onClose,
  }: {
    children?: React.ReactNode;
    footer?: React.ReactNode;
    onClose?: () => void;
  }) => (
    <div>
      <button type="button" onClick={onClose}>
        close-form
      </button>
      {children}
      {footer}
    </div>
  ),
}));
jest.mock('@/components/modals/DiscardChangesModal', () => ({
  DiscardChangesModal: ({
    visible,
    onClose,
    onConfirm,
  }: {
    visible: boolean;
    onClose: () => void;
    onConfirm: () => void;
  }) =>
    visible ? (
      <div>
        <span>common.discardChanges.title</span>
        <button type="button" onClick={onClose}>
          common.discardChanges.keepEditing
        </button>
        <button type="button" onClick={onConfirm}>
          common.discardChanges.discard
        </button>
      </div>
    ) : null,
}));
jest.mock('@/components/theme/Button', () => ({
  Button: ({
    label,
    onPress,
    disabled,
  }: {
    label: string;
    onPress: () => void;
    disabled?: boolean;
  }) => (
    <button type="button" onClick={onPress} disabled={disabled}>
      {label}
    </button>
  ),
}));

const initialSets = [
  { id: 's1', weight: 80, reps: 5, partialReps: 0, rest: 120, repsInReserve: 2, rirRecorded: true },
];

describe('EditPastWorkoutDataModal footer save', () => {
  it('saves the sets and closes after onSave resolves', async () => {
    const onSave = jest.fn().mockResolvedValue(undefined);
    const onClose = jest.fn();

    render(
      <EditPastWorkoutDataModal
        visible
        onClose={onClose}
        onSave={onSave}
        workoutId="w1"
        exerciseId="fx-bench"
        initialSets={initialSets}
        units="metric"
      />
    );

    fireEvent.click(screen.getByText('common.saveChanges'));

    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    expect(onSave).toHaveBeenCalledWith(initialSets);
  });

  it('keeps the modal open when onSave rejects', async () => {
    const onSave = jest.fn().mockRejectedValue(new Error('write failed'));
    const onClose = jest.fn();

    render(
      <EditPastWorkoutDataModal
        visible
        onClose={onClose}
        onSave={onSave}
        workoutId="w1"
        exerciseId="fx-bench"
        initialSets={initialSets}
        units="metric"
      />
    );

    fireEvent.click(screen.getByText('common.saveChanges'));

    await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1));
    await new Promise((resolve) => setTimeout(resolve, 10));
    expect(onClose).not.toHaveBeenCalled();
  });
});

describe('EditPastWorkoutDataModal weights', () => {
  const poundSets = [
    {
      id: 's1',
      weight: 176.3698097,
      reps: 5,
      partialReps: 0,
      rest: 120,
      repsInReserve: 2,
      rirRecorded: true,
    },
  ];

  it('shows a converted weight with at most one decimal in pounds', () => {
    render(
      <EditPastWorkoutDataModal
        visible
        onClose={jest.fn()}
        onSave={jest.fn()}
        workoutId="w1"
        exerciseId="fx-bench"
        initialSets={poundSets}
        units="imperial"
      />
    );

    expect(screen.getByText('176.4')).toBeTruthy();
    expect(screen.queryByText(/176\.3698/)).toBeNull();
  });

  it('keeps the exact weight when it is not touched', async () => {
    const onSave = jest.fn().mockResolvedValue(undefined);

    render(
      <EditPastWorkoutDataModal
        visible
        onClose={jest.fn()}
        onSave={onSave}
        workoutId="w1"
        exerciseId="fx-bench"
        initialSets={poundSets}
        units="imperial"
      />
    );

    fireEvent.click(screen.getByText('common.saveChanges'));

    await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1));
    expect(onSave.mock.calls[0][0][0].weight).toBe(176.3698097);
  });

  it('steps the weight by one and rounds the result', async () => {
    const onSave = jest.fn().mockResolvedValue(undefined);

    render(
      <EditPastWorkoutDataModal
        visible
        onClose={jest.fn()}
        onSave={onSave}
        workoutId="w1"
        exerciseId="fx-bench"
        initialSets={poundSets}
        units="imperial"
      />
    );

    fireEvent.click(screen.getByLabelText('common.increaseValue'));
    fireEvent.click(screen.getByText('common.saveChanges'));

    await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1));
    expect(onSave.mock.calls[0][0][0].weight).toBe(177.37);
  });
});

describe('EditPastWorkoutDataModal discard check', () => {
  const renderModal = (onClose = jest.fn()) => {
    render(
      <EditPastWorkoutDataModal
        visible
        onClose={onClose}
        onSave={jest.fn()}
        workoutId="w1"
        exerciseId="fx-bench"
        initialSets={initialSets}
        units="metric"
      />
    );

    return onClose;
  };

  it('closes at once when no set changed', () => {
    const onClose = renderModal();

    fireEvent.click(screen.getByText('close-form'));

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(screen.queryByText('common.discardChanges.title')).toBeNull();
  });

  it('asks first after a set is removed, and discards only on confirm', () => {
    const onClose = renderModal();

    fireEvent.click(screen.getByText('workoutDetail.remove'));
    fireEvent.click(screen.getByText('close-form'));

    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByText('common.discardChanges.title')).toBeTruthy();

    fireEvent.click(screen.getByText('common.discardChanges.discard'));

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('stays open when the person keeps editing', () => {
    const onClose = renderModal();

    fireEvent.click(screen.getByLabelText('common.increaseValue'));
    fireEvent.click(screen.getByText('close-form'));
    fireEvent.click(screen.getByText('common.discardChanges.keepEditing'));

    expect(onClose).not.toHaveBeenCalled();
    expect(screen.queryByText('common.discardChanges.title')).toBeNull();
  });
});
