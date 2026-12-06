import type { QnBroadcastFrame } from './qnBroadcast';

export type WeighInEvent =
  { kind: 'live'; weightKg: number } | { kind: 'final'; weightKg: number } | { kind: 'idle' };

export interface WeighInTracker {
  push(frame: QnBroadcastFrame): WeighInEvent | null;
  reset(): void;
}

interface TrackerState {
  active: boolean;
  locked: boolean;
  lastLiveKg: number | null;
}

const initialState = (): TrackerState => ({ active: false, locked: false, lastLiveKg: null });

export function createWeighInTracker(): WeighInTracker {
  let state = initialState();

  return {
    push(frame: QnBroadcastFrame): WeighInEvent | null {
      if (frame.weightKg === 0) {
        const wasInProgress = state.active || state.locked;
        state = initialState();
        return wasInProgress ? { kind: 'idle' } : null;
      }

      if (frame.stable) {
        if (state.locked) {
          return null;
        }

        state = { active: true, locked: true, lastLiveKg: frame.weightKg };
        return { kind: 'final', weightKg: frame.weightKg };
      }

      if (state.locked) {
        state = initialState();
      }

      if (frame.weightKg === state.lastLiveKg) {
        return null;
      }

      state = { active: true, locked: false, lastLiveKg: frame.weightKg };
      return { kind: 'live', weightKg: frame.weightKg };
    },

    reset(): void {
      state = initialState();
    },
  };
}
