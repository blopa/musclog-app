import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';

import { VoiceCommandProvider, useVoiceCommands } from '@/context/VoiceCommandContext';
import { logTrackedMeal } from '@/services/trackedMealLogging';
import { interpretVoiceCommand } from '@/services/voiceCommand';
import { findSpokenWorkout } from '@/services/voiceWorkout';
import { takePendingVoiceAction } from '@/utils/voiceCommand/voiceActionInbox';

const mockNavigate = jest.fn();
const mockShowSnackbar = jest.fn();
const mockOpenCoach = jest.fn();
const mockEstimateMeal = jest.fn();
const mockOpenCamera = jest.fn();
const mockKeepScreenAwake = jest.fn();
const mockSettings = { isAiConfigured: true, aiProvider: 'gemini', isAiMealPhotoEnabled: true };
const mockLock = { locked: false };
const mockCycle = { isActive: true };

jest.mock('@/lang/lang', () => ({ __esModule: true, default: { t: (key: string) => key } }));
jest.mock('@/utils/coachAI', () => ({
  AiCreditsError: class AiCreditsErrorMock extends Error {},
  isAiCreditsError: () => false,
  reportAiError: jest.fn(),
}));
jest.mock('expo-router', () => ({ useRouter: () => ({ navigate: mockNavigate }) }));
jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key, i18n: { resolvedLanguage: 'en-US' } }),
}));
jest.mock('@/context/SnackbarContext', () => ({
  useSnackbar: () => ({ showSnackbar: mockShowSnackbar }),
}));
jest.mock('@/components/CoachContext', () => ({ useCoach: () => ({ openCoach: mockOpenCoach }) }));
jest.mock('@/hooks/useSettings', () => ({
  useSettings: () => mockSettings,
}));
jest.mock('@/hooks/useKeepScreenAwake', () => ({
  useKeepScreenAwake: (tag: string, enabled: boolean) => mockKeepScreenAwake(tag, enabled),
}));
jest.mock('@/components/CameraView', () => ({ useHasCamera: () => true }));
jest.mock('@/context/SmartCameraContext', () => ({
  useSmartCamera: () => ({ openCamera: mockOpenCamera }),
}));
jest.mock('@/context/AppLockContext', () => ({
  useAppLock: () => {
    const locked = mockLock.locked;

    return { isLocked: () => locked };
  },
}));
jest.mock('@/services/voiceWorkout', () => ({ findSpokenWorkout: jest.fn() }));
jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));
jest.mock('@/hooks/useOnDeviceStatus', () => ({ useOnDeviceStatus: () => ({ state: 'ready' }) }));
jest.mock('@/hooks/useMenstrualCycle', () => ({ useMenstrualCycle: () => mockCycle }));
jest.mock('@/hooks/useNavigationItems', () => ({
  isNavItemAvailable: (item: string, isCycleActive: boolean) => item !== 'cycle' || isCycleActive,
}));
jest.mock('@/components/navigation/navDestinations', () => ({
  HOME_ROUTE: '/app',
  NAV_DESTINATIONS: {
    food: { route: '/app/nutrition/food' },
    notes: { route: '/app/notes' },
    progress: { route: '/app/progress' },
    cycle: { route: '/app/cycle' },
    workouts: { route: '/app/workout/workouts' },
  },
}));
const mockAi = {
  progress: null,
  abandon: jest.fn(),
  run: jest.fn(),
  setProgress: jest.fn(),
};
jest.mock('@/components/camera/useCameraAiProcessing', () => ({
  useCameraAiProcessing: () => mockAi,
}));
jest.mock('@/components/camera/useMealTextEstimate', () => ({
  useMealTextEstimate: () => mockEstimateMeal,
}));
jest.mock('@/services/trackedMealLogging', () => ({ logTrackedMeal: jest.fn() }));
jest.mock('@/services/voiceCommand', () => ({ interpretVoiceCommand: jest.fn() }));
jest.mock('@/components/modals/VoiceCommandModal', () => ({
  VoiceCommandModal: ({
    state,
    onCancel,
    onPickTool,
    onLogMeal,
    onPickWorkout,
    onSaved,
    onFlowClose,
  }: {
    state: {
      kind: string;
      transcript: string;
      workouts?: { templateId: string; name: string; planId?: string }[];
      initial?: unknown;
      action?: { kind: string };
    } | null;
    onCancel: () => void;
    onPickTool: (transcript: string, tool: string) => void;
    onLogMeal: (data: unknown) => Promise<void>;
    onPickWorkout: (workout: { templateId: string; name: string; planId?: string }) => void;
    onSaved: () => void;
    onFlowClose: () => void;
  }) => (
    <div>
      <span data-testid="modal-state">{state?.kind ?? 'closed'}</span>
      {state ? <button onClick={onCancel}>modal-cancel</button> : null}
      {state?.kind === 'workoutChoice'
        ? state.workouts?.map((workout) => (
            <button key={workout.templateId} onClick={() => onPickWorkout(workout)}>
              {workout.name}
            </button>
          ))
        : null}
      {state?.kind === 'cardio' ? (
        <>
          <span data-testid="cardio-initial">{JSON.stringify(state.initial)}</span>
          <button onClick={onSaved}>cardio-logged</button>
          <button onClick={onFlowClose}>cardio-close</button>
        </>
      ) : null}
      {state?.kind === 'pick' ? (
        <button onClick={() => onPickTool(state.transcript, 'copy_meal')}>modal-pick</button>
      ) : null}
      {state?.kind === 'confirm' ? (
        <>
          <span data-testid="modal-action">{state.action?.kind}</span>
          <button
            onClick={() => {
              onSaved();
              onFlowClose();
            }}
          >
            modal-confirm-saved
          </button>
          <button onClick={onFlowClose}>modal-confirm-dismissed</button>
        </>
      ) : null}
      {state?.kind === 'mealReview' ? (
        <>
          <button
            onClick={() =>
              void onLogMeal({
                date: new Date(2026, 10, 26),
                consumedTime: null,
                changedRows: [0],
                mealType: 'lunch',
                mealName: 'Oats',
                ingredients: [{ name: 'oats', grams: 120 }],
              })
            }
          >
            modal-log-meal
          </button>
          <button onClick={onFlowClose}>modal-meal-close</button>
        </>
      ) : null}
    </div>
  ),
}));

const mockInterpret = interpretVoiceCommand as jest.Mock;
const mockLogTrackedMeal = logTrackedMeal as jest.Mock;
const mockFindWorkout = findSpokenWorkout as jest.Mock;

const DAY = new Date(2026, 10, 26);
const REVIEW = {
  meal: { name: 'Oats', type: 'Breakfast', kcal: 300 },
  ingredients: [{ name: 'oats', grams: 80 }],
};

function Probe() {
  const { submit } = useVoiceCommands();

  return <button onClick={() => submit('same breakfast as yesterday')}>submit</button>;
}

function renderProvider() {
  return render(
    <VoiceCommandProvider>
      <Probe />
    </VoiceCommandProvider>
  );
}

const SNACKBAR_OPTIONS = { duration: 4000 };

beforeEach(() => {
  jest.clearAllMocks();
  mockCycle.isActive = true;
  mockSettings.isAiMealPhotoEnabled = true;
  mockLock.locked = false;
  mockEstimateMeal.mockReset();
  takePendingVoiceAction(['addNote', 'copyMeal', 'searchFood', 'logWeight', 'previewWorkout']);
});

describe('VoiceCommandProvider', () => {
  it('opens the coach with the spoken text in its composer', async () => {
    mockInterpret.mockResolvedValue({
      kind: 'action',
      offered: ['ask_coach'],
      action: { kind: 'askCoach', text: 'How much protein?' },
    });
    renderProvider();
    fireEvent.click(screen.getByText('submit'));
    await waitFor(() =>
      expect(mockOpenCoach).toHaveBeenCalledWith({ composerText: 'How much protein?' })
    );
    expect(mockShowSnackbar).not.toHaveBeenCalled();
  });

  it.each([
    ['barcode-scan', false, { mode: 'barcode-scan', showBarcodeTextSearch: true }],
    ['ai-meal-photo', true, { mode: 'ai-meal-photo', showBarcodeTextSearch: true }],
    ['ai-meal-photo', false, { showBarcodeTextSearch: true }],
  ])('opens camera mode %s with photo availability %s', async (mode, enabled, options) => {
    mockSettings.isAiMealPhotoEnabled = enabled;
    mockInterpret.mockResolvedValue({
      kind: 'action',
      offered: ['open_camera'],
      action: { kind: 'openCamera', mode },
    });
    renderProvider();
    fireEvent.click(screen.getByText('submit'));
    await waitFor(() => expect(mockOpenCamera).toHaveBeenCalledWith(options));
    expect(mockInterpret).toHaveBeenCalledWith(
      expect.any(String),
      expect.objectContaining({ hasCamera: true })
    );
    expect(mockShowSnackbar).not.toHaveBeenCalled();
  });

  it('opens the named workout preview through the inbox', async () => {
    mockInterpret.mockResolvedValue({
      kind: 'action',
      offered: ['start_workout'],
      action: { kind: 'startWorkout', said: 'start push' },
    });
    mockFindWorkout.mockResolvedValue({
      kind: 'found',
      workout: { templateId: 'w', name: 'Push', planId: 'p' },
    });
    renderProvider();
    fireEvent.click(screen.getByText('submit'));
    await waitFor(() => expect(mockNavigate).toHaveBeenCalledWith('/app/workout/workouts'));
    expect(takePendingVoiceAction(['previewWorkout'])).toEqual({
      kind: 'previewWorkout',
      templateId: 'w',
      planId: 'p',
    });
  });

  it('resumes an active workout and explains that it is running', async () => {
    mockInterpret.mockResolvedValue({
      kind: 'action',
      offered: ['start_workout'],
      action: { kind: 'startWorkout', said: 'start workout' },
    });
    mockFindWorkout.mockResolvedValue({ kind: 'active', workoutLogId: 'log1' });
    renderProvider();
    fireEvent.click(screen.getByText('submit'));
    await waitFor(() =>
      expect(mockNavigate).toHaveBeenCalledWith('/app/workout/workout-session?workoutLogId=log1')
    );
    expect(mockShowSnackbar).toHaveBeenCalledWith('success', 'voiceInput.command.workoutActive');
  });

  it.each([false, true])('handles workout choices with locked area %s', async (locked) => {
    mockLock.locked = locked;
    mockInterpret.mockResolvedValue({
      kind: 'action',
      offered: ['start_workout'],
      action: { kind: 'startWorkout', said: 'start' },
    });
    mockFindWorkout.mockResolvedValue({
      kind: 'choose',
      workouts: [{ templateId: 'w', name: 'Push' }],
    });
    renderProvider();
    fireEvent.click(screen.getByText('submit'));
    if (locked) {
      await waitFor(() => expect(mockNavigate).toHaveBeenCalledWith('/app/workout/workouts'));
      expect(screen.queryByText('Push')).toBeNull();
    } else {
      await waitFor(() => expect(screen.getByText('Push')).toBeTruthy());
      fireEvent.click(screen.getByText('Push'));
      expect(takePendingVoiceAction(['previewWorkout'])).toEqual({
        kind: 'previewWorkout',
        templateId: 'w',
        planId: undefined,
      });
    }
  });

  it('shows a wrong-task notice when a workout list is cancelled', async () => {
    mockInterpret.mockResolvedValue({
      kind: 'action',
      offered: ['start_workout'],
      action: { kind: 'startWorkout', said: 'start' },
    });
    mockFindWorkout.mockResolvedValue({
      kind: 'choose',
      workouts: [{ templateId: 'w', name: 'Push' }],
    });
    renderProvider();
    fireEvent.click(screen.getByText('submit'));
    await waitFor(() => expect(screen.getByText('Push')).toBeTruthy());
    fireEvent.click(screen.getByText('modal-cancel'));
    expect(mockShowSnackbar).toHaveBeenCalledWith(
      'success',
      'voiceInput.command.wrongTask',
      expect.anything()
    );
  });

  it('does not expose a workout list when the area locks during lookup', async () => {
    let finish: (value: unknown) => void = () => {};
    mockInterpret.mockResolvedValue({
      kind: 'action',
      offered: ['start_workout'],
      action: { kind: 'startWorkout', said: 'start' },
    });
    mockFindWorkout.mockReturnValue(
      new Promise((resolve) => {
        finish = resolve;
      })
    );
    const { rerender } = renderProvider();
    fireEvent.click(screen.getByText('submit'));
    await waitFor(() => expect(mockFindWorkout).toHaveBeenCalled());
    mockLock.locked = true;
    rerender(
      <VoiceCommandProvider>
        <Probe />
      </VoiceCommandProvider>
    );
    await act(async () =>
      finish({ kind: 'choose', workouts: [{ templateId: 'w', name: 'Push' }] })
    );
    expect(screen.queryByText('Push')).toBeNull();
    expect(mockNavigate).toHaveBeenCalledWith('/app/workout/workouts');
  });

  it('closes a workout list and navigates when the area locks', async () => {
    mockInterpret.mockResolvedValue({
      kind: 'action',
      offered: ['start_workout'],
      action: { kind: 'startWorkout', said: 'start' },
    });
    mockFindWorkout.mockResolvedValue({
      kind: 'choose',
      workouts: [{ templateId: 'w', name: 'Push' }],
    });
    const { rerender } = renderProvider();
    fireEvent.click(screen.getByText('submit'));
    await waitFor(() => expect(screen.getByText('Push')).toBeTruthy());
    mockLock.locked = true;
    rerender(
      <VoiceCommandProvider>
        <Probe />
      </VoiceCommandProvider>
    );
    expect(screen.queryByText('Push')).toBeNull();
    expect(mockNavigate).toHaveBeenCalledWith('/app/workout/workouts');
  });

  it('ignores a workout lookup that finishes after cancellation', async () => {
    let finish: (value: unknown) => void = () => {};
    mockInterpret.mockResolvedValue({
      kind: 'action',
      offered: ['start_workout'],
      action: { kind: 'startWorkout', said: 'start' },
    });
    mockFindWorkout.mockReturnValue(
      new Promise((resolve) => {
        finish = resolve;
      })
    );
    renderProvider();
    fireEvent.click(screen.getByText('submit'));
    await waitFor(() => expect(mockFindWorkout).toHaveBeenCalled());
    fireEvent.click(screen.getByText('modal-cancel'));
    await act(async () => finish({ kind: 'found', workout: { templateId: 'w', name: 'Push' } }));
    expect(mockNavigate).not.toHaveBeenCalled();
    expect(mockShowSnackbar).not.toHaveBeenCalled();
  });

  it.each([false, true])('prefills cardio and handles close with saved %s', async (saved) => {
    mockInterpret.mockResolvedValue({
      kind: 'action',
      offered: ['log_cardio'],
      action: { kind: 'logCardio', day: DAY, activity: 'walk', distanceM: 5000, durationS: null },
    });
    renderProvider();
    fireEvent.click(screen.getByText('submit'));
    await waitFor(() => expect(screen.getByTestId('modal-state').textContent).toBe('cardio'));
    const initial = JSON.parse(screen.getByTestId('cardio-initial').textContent ?? '{}');
    expect(initial).toEqual(
      expect.objectContaining({
        activity: 'walk',
        distanceM: 5000,
        durationS: null,
        endedAt: expect.any(String),
      })
    );
    const endedAt = new Date(initial.endedAt);
    expect([endedAt.getFullYear(), endedAt.getMonth(), endedAt.getDate()]).toEqual([
      DAY.getFullYear(),
      DAY.getMonth(),
      DAY.getDate(),
    ]);
    if (saved) fireEvent.click(screen.getByText('cardio-logged'));
    fireEvent.click(screen.getByText('cardio-close'));
    if (saved) expect(mockShowSnackbar).not.toHaveBeenCalled();
    else
      expect(mockShowSnackbar).toHaveBeenCalledWith(
        'success',
        'voiceInput.command.wrongTask',
        expect.anything()
      );
  });
  it('stores the action, opens the food diary and closes the modal on an action outcome', async () => {
    mockInterpret.mockResolvedValue({
      kind: 'action',
      offered: ['search_food'],
      action: { kind: 'searchFood', day: DAY, mealType: 'lunch', query: 'egg' },
    });
    renderProvider();

    fireEvent.click(screen.getByText('submit'));

    await waitFor(() => expect(mockNavigate).toHaveBeenCalledWith('/app/nutrition/food'));
    expect(takePendingVoiceAction(['searchFood'])).toEqual(
      expect.objectContaining({ kind: 'searchFood', query: 'egg' })
    );
    expect(screen.getByTestId('modal-state').textContent).toBe('closed');
    expect(mockShowSnackbar).not.toHaveBeenCalled();
  });

  it('leaves a note pending for the notes screen and navigates there', async () => {
    mockInterpret.mockResolvedValue({
      kind: 'action',
      offered: ['add_note'],
      action: { kind: 'addNote', body: 'bought oats' },
    });
    renderProvider();

    fireEvent.click(screen.getByText('submit'));

    await waitFor(() => expect(mockNavigate).toHaveBeenCalledWith('/app/notes'));
    expect(takePendingVoiceAction(['addNote'])).toEqual({
      kind: 'addNote',
      body: 'bought oats',
    });
    expect(takePendingVoiceAction(['searchFood'])).toBeNull();
    expect(mockShowSnackbar).not.toHaveBeenCalled();
  });

  it('navigates to a screen at once and shows the wrong-task snackbar', async () => {
    mockInterpret.mockResolvedValue({
      kind: 'action',
      offered: ['go_to'],
      action: { kind: 'goTo', screen: 'progress' },
    });
    renderProvider();

    fireEvent.click(screen.getByText('submit'));

    await waitFor(() => expect(mockNavigate).toHaveBeenCalledWith('/app/progress'));
    expect(screen.getByTestId('modal-state').textContent).toBe('closed');
    expect(mockShowSnackbar).toHaveBeenCalledWith(
      'success',
      'voiceInput.command.wrongTask',
      expect.objectContaining({ action: 'voiceInput.command.openAiSettings' })
    );
  });

  it('goes home through the home route', async () => {
    mockInterpret.mockResolvedValue({
      kind: 'action',
      offered: ['go_to'],
      action: { kind: 'goTo', screen: 'home' },
    });
    renderProvider();

    fireEvent.click(screen.getByText('submit'));

    await waitFor(() => expect(mockNavigate).toHaveBeenCalledWith('/app'));
  });

  it('opens the picker, and navigates nowhere, for cycle while cycle tracking is off', async () => {
    mockCycle.isActive = false;
    mockInterpret.mockResolvedValue({
      kind: 'action',
      offered: ['go_to'],
      action: { kind: 'goTo', screen: 'cycle' },
    });
    renderProvider();

    fireEvent.click(screen.getByText('submit'));

    await waitFor(() => expect(screen.getByTestId('modal-state').textContent).toBe('pick'));
    expect(mockNavigate).not.toHaveBeenCalled();
    expect(mockShowSnackbar).not.toHaveBeenCalled();
  });

  it('shows the weigh-in state for a logWeight action and writes nothing itself', async () => {
    mockInterpret.mockResolvedValue({
      kind: 'action',
      offered: ['log_weight'],
      action: { kind: 'logWeight', day: DAY, weightKg: 81.5 },
    });
    renderProvider();

    fireEvent.click(screen.getByText('submit'));

    await waitFor(() => expect(screen.getByTestId('modal-state').textContent).toBe('confirm'));
    expect(screen.getByTestId('modal-action').textContent).toBe('logWeight');
    expect(mockNavigate).not.toHaveBeenCalled();
    expect(mockLogTrackedMeal).not.toHaveBeenCalled();
  });

  it('opens the body-fat confirmation for a logBodyFat action', async () => {
    mockInterpret.mockResolvedValue({
      kind: 'action',
      offered: ['log_body_fat'],
      action: { kind: 'logBodyFat', day: DAY, percentage: 18 },
    });
    renderProvider();
    fireEvent.click(screen.getByText('submit'));
    await waitFor(() => expect(screen.getByTestId('modal-state').textContent).toBe('confirm'));
    expect(screen.getByTestId('modal-action').textContent).toBe('logBodyFat');
    fireEvent.click(screen.getByText('modal-confirm-saved'));
    expect(screen.getByTestId('modal-state').textContent).toBe('closed');
  });

  it('shows the measurement state for a logMeasurement action and writes nothing itself', async () => {
    mockInterpret.mockResolvedValue({
      kind: 'action',
      offered: ['log_measurement'],
      action: { kind: 'logMeasurement', day: DAY, entries: [{ type: 'waist', cm: 84 }] },
    });
    renderProvider();

    fireEvent.click(screen.getByText('submit'));

    await waitFor(() => expect(screen.getByTestId('modal-state').textContent).toBe('confirm'));
    expect(screen.getByTestId('modal-action').textContent).toBe('logMeasurement');
    expect(mockNavigate).not.toHaveBeenCalled();
    expect(mockLogTrackedMeal).not.toHaveBeenCalled();

    fireEvent.click(screen.getByText('modal-confirm-saved'));

    expect(screen.getByTestId('modal-state').textContent).toBe('closed');
    expect(mockShowSnackbar).not.toHaveBeenCalled();
  });

  it('starts the meal estimate for logMeal and then shows the review', async () => {
    mockInterpret.mockResolvedValue({
      kind: 'action',
      offered: ['log_meal'],
      action: { kind: 'logMeal', day: DAY, mealType: 'lunch', description: 'chicken and rice' },
    });
    mockEstimateMeal.mockImplementation(async ({ onEstimate }) => {
      onEstimate(REVIEW);
    });
    renderProvider();

    fireEvent.click(screen.getByText('submit'));

    await waitFor(() => expect(screen.getByTestId('modal-state').textContent).toBe('mealReview'));
    expect(mockEstimateMeal).toHaveBeenCalledWith(
      expect.objectContaining({ transcript: 'chicken and rice' })
    );
    expect(mockLogTrackedMeal).not.toHaveBeenCalled();
  });

  it('keeps the screen awake while estimating a meal and releases it for review', async () => {
    mockInterpret.mockResolvedValue({
      kind: 'action',
      offered: ['log_meal'],
      action: { kind: 'logMeal', day: DAY, mealType: 'lunch', description: 'soup' },
    });
    let finishEstimate: () => void = () => {};
    mockEstimateMeal.mockImplementation(({ onEstimate }) => {
      finishEstimate = () => onEstimate(REVIEW);
      return new Promise(() => {});
    });
    renderProvider();

    fireEvent.click(screen.getByText('submit'));
    await waitFor(() => expect(screen.getByTestId('modal-state').textContent).toBe('estimating'));
    expect(mockKeepScreenAwake).toHaveBeenLastCalledWith('voice-command-processing', true);

    act(() => finishEstimate());
    expect(screen.getByTestId('modal-state').textContent).toBe('mealReview');
    expect(mockKeepScreenAwake).toHaveBeenLastCalledWith('voice-command-processing', false);
  });

  it('closes the meal review without logging when the estimate fails', async () => {
    mockInterpret.mockResolvedValue({
      kind: 'action',
      offered: ['log_meal'],
      action: { kind: 'logMeal', day: DAY, mealType: 'lunch', description: 'soup' },
    });
    mockEstimateMeal.mockImplementation(async ({ onFailure }) => {
      onFailure();
    });
    renderProvider();

    fireEvent.click(screen.getByText('submit'));

    await waitFor(() => expect(screen.getByTestId('modal-state').textContent).toBe('closed'));
    expect(mockLogTrackedMeal).not.toHaveBeenCalled();
  });

  it('logs the reviewed meal through logTrackedMeal and opens the diary on its day', async () => {
    mockInterpret.mockResolvedValue({
      kind: 'action',
      offered: ['log_meal'],
      action: { kind: 'logMeal', day: DAY, mealType: 'lunch', description: 'oats' },
    });
    mockEstimateMeal.mockImplementation(async ({ onEstimate }) => {
      onEstimate(REVIEW);
    });
    renderProvider();
    fireEvent.click(screen.getByText('submit'));
    await waitFor(() => expect(screen.getByTestId('modal-state').textContent).toBe('mealReview'));

    await act(async () => {
      fireEvent.click(screen.getByText('modal-log-meal'));
    });

    expect(mockLogTrackedMeal).toHaveBeenCalledTimes(1);
    expect(mockLogTrackedMeal).toHaveBeenCalledWith(
      expect.objectContaining({
        ingredients: [{ name: 'oats', grams: 120 }],
        changedRows: [0],
        mealType: 'lunch',
        mealName: 'Oats',
      })
    );
    expect(mockNavigate).toHaveBeenCalledWith({
      pathname: '/app/nutrition/food',
      params: { date: '2026-11-26' },
    });
  });

  it('closes a meal review without logging and shows the wrong-task snackbar', async () => {
    mockInterpret.mockResolvedValue({
      kind: 'action',
      offered: ['log_meal'],
      action: { kind: 'logMeal', day: DAY, mealType: 'lunch', description: 'oats' },
    });
    mockEstimateMeal.mockImplementation(async ({ onEstimate }) => {
      onEstimate(REVIEW);
    });
    renderProvider();
    fireEvent.click(screen.getByText('submit'));
    await waitFor(() => expect(screen.getByTestId('modal-state').textContent).toBe('mealReview'));

    fireEvent.click(screen.getByText('modal-meal-close'));

    expect(mockLogTrackedMeal).not.toHaveBeenCalled();
    expect(mockShowSnackbar).toHaveBeenCalledWith(
      'success',
      'voiceInput.command.wrongTask',
      expect.anything()
    );
  });

  it('closes the weigh-in with saved and shows no wrong-task notice', async () => {
    mockInterpret.mockResolvedValue({
      kind: 'action',
      offered: ['log_weight'],
      action: { kind: 'logWeight', day: DAY, weightKg: 80 },
    });
    renderProvider();
    fireEvent.click(screen.getByText('submit'));
    await waitFor(() => expect(screen.getByTestId('modal-state').textContent).toBe('confirm'));

    fireEvent.click(screen.getByText('modal-confirm-saved'));

    expect(screen.getByTestId('modal-state').textContent).toBe('closed');
    expect(mockShowSnackbar).not.toHaveBeenCalled();
  });

  it('shows the wrong-task notice when a confirmation sheet is dismissed', async () => {
    mockInterpret.mockResolvedValue({
      kind: 'action',
      offered: ['log_weight'],
      action: { kind: 'logWeight', day: DAY, weightKg: 80 },
    });
    renderProvider();
    fireEvent.click(screen.getByText('submit'));
    await waitFor(() => expect(screen.getByTestId('modal-state').textContent).toBe('confirm'));

    fireEvent.click(screen.getByText('modal-confirm-dismissed'));

    expect(screen.getByTestId('modal-state').textContent).toBe('closed');
    expect(mockShowSnackbar).toHaveBeenCalledWith(
      'success',
      'voiceInput.command.wrongTask',
      expect.anything()
    );
  });

  it('forgets that an earlier command was saved when the next one is dismissed', async () => {
    mockInterpret.mockResolvedValue({
      kind: 'action',
      offered: ['log_weight'],
      action: { kind: 'logWeight', day: DAY, weightKg: 80 },
    });
    renderProvider();
    fireEvent.click(screen.getByText('submit'));
    await waitFor(() => expect(screen.getByTestId('modal-state').textContent).toBe('confirm'));
    fireEvent.click(screen.getByText('modal-confirm-saved'));
    expect(mockShowSnackbar).not.toHaveBeenCalled();

    fireEvent.click(screen.getByText('submit'));
    await waitFor(() => expect(screen.getByTestId('modal-state').textContent).toBe('confirm'));
    fireEvent.click(screen.getByText('modal-confirm-dismissed'));

    expect(mockShowSnackbar).toHaveBeenCalledWith(
      'success',
      'voiceInput.command.wrongTask',
      expect.anything()
    );
  });

  it.each(['noAction', 'cantDetermine', 'missingFood', 'sourceNotEarlier', 'unreadable'])(
    'asks which tool was meant for %s',
    async (reason) => {
      mockInterpret.mockResolvedValue({ kind: 'rejected', reason, offered: ['copy_meal'] });
      renderProvider();

      fireEvent.click(screen.getByText('submit'));

      await waitFor(() => expect(screen.getByTestId('modal-state').textContent).toBe('pick'));
      expect(mockShowSnackbar).not.toHaveBeenCalled();
      expect(mockNavigate).not.toHaveBeenCalled();
      expect(takePendingVoiceAction(['copyMeal'])).toBeNull();
    }
  );

  it('sends the same sentence again with the picked tool', async () => {
    mockInterpret.mockResolvedValueOnce({
      kind: 'rejected',
      reason: 'cantDetermine',
      offered: ['copy_meal'],
    });
    mockInterpret.mockResolvedValueOnce({
      kind: 'action',
      offered: ['copy_meal'],
      action: { kind: 'copyMeal', targetDay: DAY, sourceDay: null, meals: null },
    });
    renderProvider();
    fireEvent.click(screen.getByText('submit'));
    await waitFor(() => expect(screen.getByText('modal-pick')).toBeTruthy());

    fireEvent.click(screen.getByText('modal-pick'));

    await waitFor(() => expect(mockNavigate).toHaveBeenCalled());
    expect(mockInterpret).toHaveBeenLastCalledWith(
      'same breakfast as yesterday',
      expect.objectContaining({ tool: 'copy_meal' })
    );
  });

  it('shows the generic failure snackbar when no provider can answer', async () => {
    mockInterpret.mockResolvedValue({ kind: 'unavailable' });
    renderProvider();

    fireEvent.click(screen.getByText('submit'));

    await waitFor(() =>
      expect(mockShowSnackbar).toHaveBeenCalledWith(
        'error',
        'voiceInput.command.failed',
        SNACKBAR_OPTIONS
      )
    );
    expect(mockNavigate).not.toHaveBeenCalled();
  });

  it('shows an error snackbar when the request throws', async () => {
    mockInterpret.mockRejectedValue(new Error('boom'));
    renderProvider();

    fireEvent.click(screen.getByText('submit'));

    await waitFor(() =>
      expect(mockShowSnackbar).toHaveBeenCalledWith(
        'error',
        'voiceInput.command.failed',
        SNACKBAR_OPTIONS
      )
    );
    expect(mockNavigate).not.toHaveBeenCalled();
  });

  it('neither navigates nor shows a snackbar when the person cancels a pending request', async () => {
    let resolveRequest: (value: unknown) => void = () => {};
    mockInterpret.mockReturnValue(
      new Promise((resolve) => {
        resolveRequest = resolve;
      })
    );
    renderProvider();

    fireEvent.click(screen.getByText('submit'));
    expect(screen.getByTestId('modal-state').textContent).toBe('working');
    expect(mockKeepScreenAwake).toHaveBeenLastCalledWith('voice-command-processing', true);

    fireEvent.click(screen.getByText('modal-cancel'));
    expect(screen.getByTestId('modal-state').textContent).toBe('closed');
    expect(mockKeepScreenAwake).toHaveBeenLastCalledWith('voice-command-processing', false);

    await act(async () => {
      resolveRequest({
        kind: 'action',
        offered: ['search_food'],
        action: {
          kind: 'searchFood',
          day: DAY,
          mealType: 'lunch',
          query: 'egg',
        },
      });
    });

    expect(mockNavigate).not.toHaveBeenCalled();
    expect(mockShowSnackbar).not.toHaveBeenCalled();
    expect(takePendingVoiceAction(['searchFood'])).toBeNull();
  });

  it('aborts an older request and ignores its late reply when a new one starts', async () => {
    let resolveFirst: (value: unknown) => void = () => {};
    mockInterpret
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            resolveFirst = resolve;
          })
      )
      .mockResolvedValueOnce({
        kind: 'action',
        offered: ['ask_coach'],
        action: { kind: 'askCoach', text: 'New request' },
      });
    renderProvider();

    fireEvent.click(screen.getByText('submit'));
    const firstSignal: AbortSignal = mockInterpret.mock.calls[0][1].signal;
    fireEvent.click(screen.getByText('submit'));
    expect(firstSignal.aborted).toBe(true);
    await waitFor(() =>
      expect(mockOpenCoach).toHaveBeenCalledWith({ composerText: 'New request' })
    );

    await act(async () =>
      resolveFirst({
        kind: 'action',
        offered: ['search_food'],
        action: { kind: 'searchFood', day: DAY, mealType: 'lunch', query: 'egg' },
      })
    );
    expect(mockNavigate).not.toHaveBeenCalled();
    expect(takePendingVoiceAction(['searchFood'])).toBeNull();
  });
});
