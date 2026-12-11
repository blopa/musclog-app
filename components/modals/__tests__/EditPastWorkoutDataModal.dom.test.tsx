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
  }: {
    children?: React.ReactNode;
    footer?: React.ReactNode;
  }) => (
    <div>
      {children}
      {footer}
    </div>
  ),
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
