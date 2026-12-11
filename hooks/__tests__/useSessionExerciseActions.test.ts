import { act, renderHook } from '@testing-library/react';

import { useSessionExerciseActions } from '@/hooks/useSessionExerciseActions';
import { ExerciseRestrictionService } from '@/database/services/ExerciseRestrictionService';
import { WorkoutLogExerciseService } from '@/database/services/WorkoutLogExerciseService';
import { WorkoutSessionService } from '@/database/services/WorkoutSessionService';

const mockShowSnackbar = jest.fn();
jest.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
jest.mock('@/context/SnackbarContext', () => ({
  useSnackbar: () => ({ showSnackbar: mockShowSnackbar }),
}));
jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));
jest.mock('@/database/services/WorkoutLogExerciseService', () => ({
  WorkoutLogExerciseService: {
    replaceLogExercise: jest.fn(async () => {}),
    addWarmupSets: jest.fn(async () => 2),
    removePlannedWarmupSets: jest.fn(async () => 1),
    addSet: jest.fn(async () => true),
    removeExtraSet: jest.fn(async () => true),
  },
}));
jest.mock('@/database/services/WorkoutSessionService', () => ({
  WorkoutSessionService: { saveSetNote: jest.fn(async () => {}) },
}));
jest.mock('@/database/services/WorkoutTemplateService', () => ({
  WorkoutTemplateService: {
    getSuggestedWeightAndRepsForExercise: jest.fn(async () => ({ weightKg: 20, reps: 10 })),
  },
}));
jest.mock('@/database/services/ExerciseRestrictionService', () => ({
  MAX_EXERCISE_RESTRICTIONS: 300,
  ExerciseRestrictionService: { set: jest.fn(async () => ({ ok: true })) },
}));
jest.mock('@/database/services/GymService', () => ({ GymService: { removeEquipment: jest.fn() } }));
jest.mock('@/database/services/ExerciseUserSettingsService', () => ({
  ExerciseUserSettingsService: {},
}));

const target = {
  set: { logExerciseId: 'block-1' },
  exercise: { id: 'bench', name: 'Bench', equipmentType: 'barbell' },
} as never;
const swapTo = { id: 'fly', name: 'Fly', muscleGroup: 'chest' } as never;

function setup() {
  const refresh = jest.fn(async () => {});
  const { result } = renderHook(() =>
    useSessionExerciseActions({
      target,
      gym: null,
      exerciseNote: undefined,
      refresh,
      setIsSaving: jest.fn(),
    })
  );
  return { result, refresh };
}

describe('useSessionExerciseActions.replaceExercise', () => {
  beforeEach(() => jest.clearAllMocks());

  it('reports success so the caller may clear the old exercise’s typed values', async () => {
    const { result, refresh } = setup();
    let ok: boolean | undefined;
    await act(async () => {
      ok = await result.current.replaceExercise(swapTo, { reason: 'just_today' });
    });
    expect(ok).toBe(true);
    expect(refresh).toHaveBeenCalled();
  });

  it('reports failure when the swap itself fails, so nothing the user typed is thrown away', async () => {
    jest
      .mocked(WorkoutLogExerciseService.replaceLogExercise)
      .mockRejectedValueOnce(new Error('disk full'));
    const { result } = setup();
    let ok: boolean | undefined;
    await act(async () => {
      ok = await result.current.replaceExercise(swapTo, { reason: 'just_today' });
    });
    expect(ok).toBe(false);
  });

  it('still reports the swap as done when only remembering the choice fails', async () => {
    jest.mocked(ExerciseRestrictionService.set).mockRejectedValueOnce(new Error('nope'));
    const { result } = setup();
    let ok: boolean | undefined;
    await act(async () => {
      ok = await result.current.replaceExercise(swapTo, {
        reason: 'dislike',
        restriction: { kind: 'dislike' },
      } as never);
    });
    expect(ok).toBe(true);
  });
});

describe('useSessionExerciseActions set writes', () => {
  beforeEach(() => jest.clearAllMocks());

  it('adds warm-ups to the named exercise and refreshes', async () => {
    const { result, refresh } = setup();
    let ok: boolean | undefined;
    await act(async () => {
      ok = await result.current.warmups('block-9', [{ weightKg: 40, reps: 5 }]);
    });
    expect(ok).toBe(true);
    expect(WorkoutLogExerciseService.addWarmupSets).toHaveBeenCalledWith(
      'block-9',
      [{ weightKg: 40, reps: 5 }],
      expect.objectContaining({ restTimeAfter: expect.any(Number) })
    );
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it('removes warm-ups, adds a set and removes a set through the same saving path', async () => {
    const { result, refresh } = setup();
    await act(async () => {
      await result.current.warmups('block-9', 'remove');
      await result.current.addSet('block-9');
      await result.current.removeSet('set-3');
    });
    expect(WorkoutLogExerciseService.removePlannedWarmupSets).toHaveBeenCalledWith('block-9');
    expect(WorkoutLogExerciseService.addSet).toHaveBeenCalledWith('block-9');
    expect(WorkoutLogExerciseService.removeExtraSet).toHaveBeenCalledWith('set-3');
    expect(refresh).toHaveBeenCalledTimes(3);
  });

  it('reports a failed write as false and skips the refresh', async () => {
    jest.mocked(WorkoutLogExerciseService.addSet).mockRejectedValueOnce(new Error('nope'));
    const { result, refresh } = setup();
    let ok: boolean | undefined;
    await act(async () => {
      ok = await result.current.addSet('block-9');
    });
    expect(ok).toBe(false);
    expect(refresh).not.toHaveBeenCalled();
  });

  it('ignores a write while another is running', async () => {
    let release: () => void = () => {};
    jest
      .mocked(WorkoutLogExerciseService.addSet)
      .mockImplementationOnce(
        () => new Promise<boolean>((resolve) => (release = () => resolve(true)))
      );
    const { result } = setup();
    let first: Promise<boolean> | undefined;
    await act(async () => {
      first = result.current.addSet('block-9');
      expect(await result.current.removeSet('set-3')).toBe(false);
      release();
      await first;
    });
    expect(WorkoutLogExerciseService.removeExtraSet).not.toHaveBeenCalled();
  });

  it('saves a set note and refreshes, and rejects on failure without a snackbar', async () => {
    const { result, refresh } = setup();
    await act(async () => {
      await result.current.saveSetNote('set-1', 'felt heavy');
    });
    expect(WorkoutSessionService.saveSetNote).toHaveBeenCalledWith('set-1', 'felt heavy');
    expect(refresh).toHaveBeenCalledTimes(1);

    jest.mocked(WorkoutSessionService.saveSetNote).mockRejectedValueOnce(new Error('gone'));
    await act(async () => {
      await expect(result.current.saveSetNote('set-1', 'x')).rejects.toThrow('gone');
    });
    expect(mockShowSnackbar).not.toHaveBeenCalled();
  });
});
