import { finalFromBroadcast } from '@/utils/scales/finalWeighIn';
import {
  INITIAL_WEIGH_IN,
  type WeighInInput,
  weighInReducer,
  type WeighInState,
} from '@/utils/scales/weighInMachine';

const FINAL = finalFromBroadcast({ family: 'qnBroadcast', weightKg: 7.8, measuredAt: 1_000 });

function run(inputs: WeighInInput[], from: WeighInState = INITIAL_WEIGH_IN): WeighInState {
  return inputs.reduce(weighInReducer, from);
}

describe('weighInReducer', () => {
  it('starts idle', () => {
    expect(INITIAL_WEIGH_IN).toEqual({ kind: 'idle' });
  });

  it('follows a weigh-in from live to final', () => {
    const live = run([{ type: 'live', weightKg: 7.2 }]);
    expect(live).toEqual({ kind: 'live', weightKg: 7.2, impedanceOhm: null });

    expect(weighInReducer(live, { type: 'final', reading: FINAL })).toEqual({
      kind: 'final',
      reading: FINAL,
    });
  });

  it('takes the impedance of a live frame and keeps the same state for an identical one', () => {
    const first = run([{ type: 'live', weightKg: 80, impedanceOhm: 500 }]);
    expect(first).toEqual({ kind: 'live', weightKg: 80, impedanceOhm: 500 });

    expect(weighInReducer(first, { type: 'live', weightKg: 80, impedanceOhm: 500 })).toBe(first);
  });

  it('ignores a live value that is not a positive finite weight', () => {
    expect(weighInReducer(INITIAL_WEIGH_IN, { type: 'live', weightKg: 0 })).toBe(INITIAL_WEIGH_IN);
    expect(weighInReducer(INITIAL_WEIGH_IN, { type: 'live', weightKg: -3 })).toBe(INITIAL_WEIGH_IN);
    expect(weighInReducer(INITIAL_WEIGH_IN, { type: 'live', weightKg: Number.NaN })).toBe(
      INITIAL_WEIGH_IN
    );
  });

  it('collapses a repeated final of one weigh-in into the first one', () => {
    const first = run([{ type: 'final', reading: FINAL }]);
    const second = finalFromBroadcast({ family: 'qnBroadcast', weightKg: 7.9, measuredAt: 2_000 });

    expect(weighInReducer(first, { type: 'final', reading: second })).toBe(first);
  });

  it('starts a new weigh-in when live frames follow a final', () => {
    const afterFinal = run([{ type: 'final', reading: FINAL }]);

    expect(weighInReducer(afterFinal, { type: 'live', weightKg: 70 })).toEqual({
      kind: 'live',
      weightKg: 70,
      impedanceOhm: null,
    });
  });

  it('accepts a second final once the scale went idle in between', () => {
    const state = run([
      { type: 'final', reading: FINAL },
      { type: 'idle' },
      {
        type: 'final',
        reading: finalFromBroadcast({ family: 'qnBroadcast', weightKg: 70, measuredAt: 3_000 }),
      },
    ]);

    expect(state).toMatchObject({ kind: 'final', reading: { weightKg: 70 } });
  });

  it('goes idle when the person steps off before the weight locked', () => {
    expect(run([{ type: 'live', weightKg: 7 }, { type: 'idle' }])).toEqual({ kind: 'idle' });
  });

  it('returns the same idle object for an idle input while idle', () => {
    expect(weighInReducer(INITIAL_WEIGH_IN, { type: 'idle' })).toBe(INITIAL_WEIGH_IN);
  });

  it('stays in an error until reset, whatever arrives', () => {
    const failed = run([{ type: 'error', code: 'linkLost' }]);
    expect(failed).toEqual({ kind: 'error', code: 'linkLost' });

    expect(weighInReducer(failed, { type: 'live', weightKg: 80 })).toBe(failed);
    expect(weighInReducer(failed, { type: 'final', reading: FINAL })).toBe(failed);
    expect(weighInReducer(failed, { type: 'idle' })).toBe(failed);
    expect(weighInReducer(failed, { type: 'error', code: 'scanFailed' })).toBe(failed);
    expect(weighInReducer(failed, { type: 'reset' })).toEqual({ kind: 'idle' });
  });

  it('does not let a late error undo a reading that already arrived', () => {
    const done = run([{ type: 'final', reading: FINAL }]);

    expect(weighInReducer(done, { type: 'error', code: 'linkLost' })).toBe(done);
  });

  it('resets from any state', () => {
    expect(run([{ type: 'final', reading: FINAL }, { type: 'reset' }])).toEqual({ kind: 'idle' });
    expect(run([{ type: 'live', weightKg: 7 }, { type: 'reset' }])).toEqual({ kind: 'idle' });
  });
});
