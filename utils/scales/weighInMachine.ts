import type { FinalWeighIn, WeighInErrorCode } from '@/utils/scales/types';

export type WeighInState =
  | { kind: 'idle' }
  | { kind: 'live'; weightKg: number; impedanceOhm: number | null }
  | { kind: 'final'; reading: FinalWeighIn }
  | { kind: 'error'; code: WeighInErrorCode };

export type WeighInInput =
  | { type: 'live'; weightKg: number; impedanceOhm?: number | null }
  | { type: 'final'; reading: FinalWeighIn }
  | { type: 'idle' }
  | { type: 'error'; code: WeighInErrorCode }
  | { type: 'reset' };

export const INITIAL_WEIGH_IN: WeighInState = { kind: 'idle' };

function isUsableWeight(weightKg: number): boolean {
  return Number.isFinite(weightKg) && weightKg > 0;
}

export function weighInReducer(state: WeighInState, input: WeighInInput): WeighInState {
  if (input.type === 'reset') {
    return state.kind === 'idle' ? state : INITIAL_WEIGH_IN;
  }

  if (state.kind === 'error') {
    return state;
  }

  switch (input.type) {
    case 'live': {
      if (!isUsableWeight(input.weightKg)) {
        return state;
      }

      const impedanceOhm = input.impedanceOhm ?? null;
      if (
        state.kind === 'live' &&
        state.weightKg === input.weightKg &&
        state.impedanceOhm === impedanceOhm
      ) {
        return state;
      }

      return { kind: 'live', weightKg: input.weightKg, impedanceOhm };
    }

    case 'final':
      return state.kind === 'final' ? state : { kind: 'final', reading: input.reading };

    case 'idle':
      return state.kind === 'idle' ? state : INITIAL_WEIGH_IN;

    case 'error':
      return state.kind === 'final' ? state : { kind: 'error', code: input.code };
  }
}
