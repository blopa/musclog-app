export type WeighInEvent =
  { kind: 'live'; weightKg: number } | { kind: 'final'; weightKg: number } | { kind: 'idle' };

export interface TrackerFrame {
  weightKg: number;
  stable: boolean | null;
}

export interface StabilityRules {
  steadyFrames: number;
  steadyMs: number;
  settlingMs: number;
  newWeighInPauseMs: number;
}

export interface WeighInTracker {
  push(frame: TrackerFrame, now: number): WeighInEvent | null;
  reset(): void;
}

interface TrackerState {
  active: boolean;
  locked: boolean;
  lastLiveKg: number | null;
  steadyKg: number | null;
  steadySince: number;
  steadyCount: number;
  lastFrameAt: number | null;
}

const STEADY_TOLERANCE_KG = 0.005;

const initialState = (): TrackerState => ({
  active: false,
  locked: false,
  lastLiveKg: null,
  steadyKg: null,
  steadySince: 0,
  steadyCount: 0,
  lastFrameAt: null,
});

export function createWeighInTracker(rules: StabilityRules): WeighInTracker {
  let state = initialState();

  const heldSteady = (weightKg: number, now: number, forMs: number): boolean => {
    if (state.steadyKg !== null && Math.abs(state.steadyKg - weightKg) < STEADY_TOLERANCE_KG) {
      state.steadyCount += 1;

      return state.steadyCount >= rules.steadyFrames && now - state.steadySince >= forMs;
    }

    state.steadyKg = weightKg;
    state.steadySince = now;
    state.steadyCount = 1;

    return false;
  };

  const isFinished = (frame: TrackerFrame, now: number): boolean => {
    if (frame.stable === true) {
      return true;
    }

    return heldSteady(
      frame.weightKg,
      now,
      frame.stable === false ? rules.settlingMs : rules.steadyMs
    );
  };

  return {
    push(frame: TrackerFrame, now: number): WeighInEvent | null {
      const wentQuiet =
        state.lastFrameAt !== null && now - state.lastFrameAt >= rules.newWeighInPauseMs;
      if (wentQuiet) {
        state = initialState();
      }

      state.lastFrameAt = now;

      if (frame.weightKg === 0) {
        const wasInProgress = state.active || state.locked;
        state = { ...initialState(), lastFrameAt: now };

        return wasInProgress ? { kind: 'idle' } : null;
      }

      if (isFinished(frame, now)) {
        if (state.locked) {
          return null;
        }

        state.active = true;
        state.locked = true;
        state.lastLiveKg = frame.weightKg;

        return { kind: 'final', weightKg: frame.weightKg };
      }

      if (state.locked) {
        state = {
          ...initialState(),
          lastFrameAt: now,
          steadyKg: state.steadyKg,
          steadySince: state.steadySince,
          steadyCount: state.steadyCount,
        };
      }

      if (frame.weightKg === state.lastLiveKg) {
        return null;
      }

      state.active = true;
      state.lastLiveKg = frame.weightKg;

      return { kind: 'live', weightKg: frame.weightKg };
    },

    reset(): void {
      state = initialState();
    },
  };
}
