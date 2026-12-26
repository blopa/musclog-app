/**
 * @jest-environment jsdom
 */

import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';

import PastWorkoutDetailModal from '@/components/modals/PastWorkoutDetailModal';
import { WorkoutService } from '@/database/services/WorkoutService';

const mockOnClose = jest.fn();
const mockOnDeleted = jest.fn();
const mockShowSnackbar = jest.fn();
const mockHandleError = jest.fn();

const mockT = (key: string) => key;
const mockI18n = { language: 'en-US' };
const mockDetail = {
  workout: {
    name: 'Push day',
    date: new Date('2026-12-01T10:00:00Z'),
    totalTime: 0,
    volume: 0,
    calories: 0,
    notes: '',
    cardio: null,
    volumeTrend: { data: [] },
    exercises: [],
  },
  isLoading: false,
  isMenuVisible: true,
  setIsMenuVisible: jest.fn(),
  rawSets: [],
  logExercises: [],
  exercises: [],
  externalId: null,
  setExternalId: jest.fn(),
  reload: jest.fn(),
};

jest.mock('react-i18next', () => ({
  initReactI18next: { type: '3rdParty', init: () => undefined },
  useTranslation: () => ({ t: mockT, i18n: mockI18n }),
}));
jest.mock('@/hooks/useTheme', () => ({ useTheme: () => require('@/theme').darkTheme }));
const mockSettings = { units: 'kg' };
const mockUnitsFor = () => 'kg';
const mockEnergy = { formatEnergy: (value: number) => String(value), unitLabel: 'kcal' };
const mockFormat = { locale: 'en-US' };
const mockShare = { shareText: jest.fn() };
const mockSaveHook = { isSaving: false, error: null, saveSets: jest.fn() };
const mockChart = {
  captureRef: { current: null },
  isCapturing: false,
  captureAndShare: jest.fn(),
};
const mockExerciseSettings = { unitsFor: mockUnitsFor };

jest.mock('@/hooks/useSettings', () => ({
  useSettings: () => mockSettings,
}));
jest.mock('@/hooks/useCoachFeedback', () => ({
  useCoachFeedback: () => ({ requestFeedback: jest.fn(), isRequesting: false }),
}));
jest.mock('@/hooks/useExerciseUserSettings', () => ({
  useExerciseUserSettings: () => mockExerciseSettings,
}));
jest.mock('@/hooks/useEnergyUnit', () => ({
  useEnergyUnit: () => mockEnergy,
}));
jest.mock('@/hooks/useFormatAppNumber', () => ({
  useFormatAppNumber: () => mockFormat,
}));
jest.mock('@/hooks/useDateFnsLocale', () => ({ useDateFnsLocale: () => undefined }));
jest.mock('@/hooks/useEditWorkoutSets', () => ({
  useEditWorkoutSets: () => mockSaveHook,
}));
jest.mock('@/hooks/useNativeShareText', () => ({
  useNativeShareText: () => mockShare,
}));
jest.mock('@/hooks/useChartCapture', () => ({
  useChartCapture: () => mockChart,
}));
jest.mock('@/hooks/useExerciseVolumeTrend', () => ({
  useExerciseVolumeTrend: () => null,
}));
jest.mock('@/hooks/usePastWorkoutDetail', () => ({
  usePastWorkoutDetail: () => mockDetail,
}));
jest.mock('@/database/services/WorkoutService', () => ({
  WorkoutService: {
    deleteWorkoutLog: jest.fn(),
    getWorkoutWithDetails: jest.fn(),
  },
}));
jest.mock('@/utils/snackbarService', () => ({
  showSnackbar: (...args: unknown[]) => mockShowSnackbar(...args),
}));
jest.mock('@/utils/handleError', () => ({
  handleError: (...args: unknown[]) => mockHandleError(...args),
}));
jest.mock('@/components/modals/FullScreenModal', () => ({
  FullScreenModal: ({ visible, children }: { visible: boolean; children: React.ReactNode }) =>
    visible ? <div>{children}</div> : null,
}));
jest.mock('@/components/modals/PastWorkoutBottomMenu', () => ({
  PastWorkoutBottomMenu: ({ visible, onDelete }: { visible: boolean; onDelete?: () => void }) =>
    visible ? (
      <div>
        <span>menu</span>
        {onDelete ? <button onClick={onDelete}>menu-delete</button> : null}
      </div>
    ) : null,
}));
jest.mock('@/components/modals/ConfirmationModal', () => ({
  ConfirmationModal: ({
    visible,
    onClose,
    onConfirm,
    title,
    confirmLabel,
  }: {
    visible: boolean;
    onClose: () => void;
    onConfirm: () => void | Promise<void>;
    title: string;
    confirmLabel: string;
  }) =>
    visible ? (
      <div>
        <span>{title}</span>
        <button onClick={() => void onConfirm()}>{confirmLabel}</button>
        <button onClick={onClose}>common.cancel</button>
      </div>
    ) : null,
}));
jest.mock('@/components/modals/EditPastWorkoutDataModal', () => () => null);
jest.mock('@/components/modals/EditWorkoutMetadataModal', () => () => null);
jest.mock('@/components/modals/WorkoutSessionHistoryModal', () => ({
  WorkoutSessionHistoryModal: () => null,
}));
jest.mock('@/components/modals/WorkoutMusclesModal', () => ({
  WorkoutMusclesModal: () => null,
}));
jest.mock('@/components/workout/CardioSummaryCard', () => ({ CardioSummaryCard: () => null }));
jest.mock('@/components/workout/PlatedWorkoutSummary', () => ({
  PlatedWorkoutSummary: () => null,
}));
jest.mock('@/components/workout/VolumeTrendCard', () => ({ VolumeTrendCard: () => null }));
jest.mock('@/components/WorkoutMusclesDetails', () => ({ WorkoutMusclesDetails: () => null }));
jest.mock('@/database/services/MuscleService', () => ({ MuscleService: {} }));
jest.mock('@/services/healthConnect', () => ({ healthConnectService: {} }));
jest.mock('@/services/healthConnectWorkout', () => ({ writeWorkoutToHealthConnect: jest.fn() }));

const mockedDelete = WorkoutService.deleteWorkoutLog as jest.Mock;

function renderModal(props: Partial<React.ComponentProps<typeof PastWorkoutDetailModal>> = {}) {
  return render(
    <PastWorkoutDetailModal
      visible
      onClose={mockOnClose}
      workoutId="workout-1"
      onDeleted={mockOnDeleted}
      {...props}
    />
  );
}

describe('PastWorkoutDetailModal delete', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockedDelete.mockResolvedValue(undefined);
  });

  it('offers Delete in the menu for an open workout', () => {
    renderModal();

    expect(screen.getByText('menu-delete')).toBeTruthy();
  });

  it('hides Delete in the menu when allowDelete is false', () => {
    renderModal({ allowDelete: false });

    expect(screen.queryByText('menu-delete')).toBeNull();
  });

  it('deletes the workout, then reports and closes once confirmed', async () => {
    renderModal();

    fireEvent.click(screen.getByText('menu-delete'));
    fireEvent.click(screen.getByText('workoutDetails.delete'));

    await waitFor(() => expect(mockOnClose).toHaveBeenCalled());
    expect(mockedDelete).toHaveBeenCalledWith('workout-1');
    expect(mockOnDeleted).toHaveBeenCalledTimes(1);
    expect(mockOnDeleted.mock.invocationCallOrder[0]).toBeLessThan(
      mockOnClose.mock.invocationCallOrder[0]
    );
  });

  it('deletes nothing when the confirmation is cancelled', async () => {
    renderModal();

    fireEvent.click(screen.getByText('menu-delete'));
    await act(async () => {
      fireEvent.click(screen.getByText('common.cancel'));
    });

    expect(mockedDelete).not.toHaveBeenCalled();
    expect(mockOnClose).not.toHaveBeenCalled();
    expect(mockOnDeleted).not.toHaveBeenCalled();
  });

  it('keeps the modal open and reports the error when the delete fails', async () => {
    mockedDelete.mockRejectedValueOnce(new Error('db down'));
    renderModal();

    fireEvent.click(screen.getByText('menu-delete'));
    fireEvent.click(screen.getByText('workoutDetails.delete'));

    await waitFor(() => expect(mockHandleError).toHaveBeenCalled());
    expect(mockShowSnackbar).toHaveBeenCalledWith('error', 'errors.somethingWentWrong');
    expect(mockOnClose).not.toHaveBeenCalled();
    expect(mockOnDeleted).not.toHaveBeenCalled();
  });
});
