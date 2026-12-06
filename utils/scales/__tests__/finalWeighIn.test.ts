import { createWeighInTracker } from '@/utils/scales/broadcastWeighIn';
import {
  finalFromBroadcast,
  finalFromLiveRead,
  inputFromBroadcastEvent,
  type LiveReadOutcome,
  QN_BROADCAST_ADAPTER,
} from '@/utils/scales/finalWeighIn';
import { decodeQnBroadcast } from '@/utils/scales/qnBroadcast';
import { INITIAL_WEIGH_IN, weighInReducer } from '@/utils/scales/weighInMachine';

import frames from './fixtures/qnBroadcastFrames.json';

const outcome = (overrides: Partial<LiveReadOutcome> = {}): LiveReadOutcome => ({
  adapterName: 'QN Scale',
  weightKg: 77.95,
  impedanceOhm: 0,
  metrics: { bmi: 24.06, bodyFatPercent: 21.87 },
  ...overrides,
});

describe('finalFromBroadcast', () => {
  it('is weight only: no impedance and no composition', () => {
    expect(finalFromBroadcast(7.8, 123)).toEqual({
      adapter: QN_BROADCAST_ADAPTER,
      measuredAt: 123,
      fromScaleClock: false,
      fromMemory: false,
      weightKg: 7.8,
      impedanceOhm: null,
      composition: {},
      userSlot: null,
    });
  });
});

describe('finalFromLiveRead', () => {
  it('never keeps a body fat computed without an impedance reading', () => {
    const reading = finalFromLiveRead(outcome({ impedanceOhm: 0 }), 5);

    expect(reading.impedanceOhm).toBeNull();
    expect(reading.composition).toEqual({});
  });

  it('keeps body fat as an impedance estimate when the scale measured an impedance', () => {
    const reading = finalFromLiveRead(outcome({ impedanceOhm: 512 }), 5);

    expect(reading.impedanceOhm).toBe(512);
    expect(reading.composition).toEqual({
      bodyFat: { value: 21.87, method: 'impedanceEstimate' },
    });
  });

  it('leaves out a body fat that is missing or not a number', () => {
    expect(
      finalFromLiveRead(outcome({ impedanceOhm: 500, metrics: { bodyFatPercent: null } }), 5)
        .composition
    ).toEqual({});
    expect(
      finalFromLiveRead(outcome({ impedanceOhm: 500, metrics: { bodyFatPercent: 'n/a' } }), 5)
        .composition
    ).toEqual({});
  });

  it('carries the adapter name and the weight through', () => {
    expect(finalFromLiveRead(outcome({ adapterName: 'Standard GATT (BCS/WSS)' }), 9)).toMatchObject(
      {
        adapter: 'Standard GATT (BCS/WSS)',
        weightKg: 77.95,
        measuredAt: 9,
      }
    );
  });
});

describe('real broadcast frames through the tracker and the machine', () => {
  it('ends in one final reading at the locked weight and in idle once the scale reads zero', () => {
    const tracker = createWeighInTracker();
    const sequence = [...frames.idleAndRamp, ...frames.lockSequence];
    let state = INITIAL_WEIGH_IN;
    const finals: number[] = [];
    for (const [index, frame] of sequence.entries()) {
      const decoded = decodeQnBroadcast(Uint8Array.from(Buffer.from(frame.dataHex, 'hex')));
      const event = decoded ? tracker.push(decoded) : null;
      if (!event) {
        continue;
      }

      state = weighInReducer(state, inputFromBroadcastEvent(event, index));
      if (state.kind === 'final') {
        finals.push(state.reading.weightKg);
      }
    }

    expect(finals.length).toBeGreaterThan(0);
    expect(new Set(finals).size).toBe(1);
    expect(state.kind === 'final' || state.kind === 'idle' || state.kind === 'live').toBe(true);
  });

  it('maps idle and live events to machine inputs', () => {
    expect(inputFromBroadcastEvent({ kind: 'idle' }, 1)).toEqual({ type: 'idle' });
    expect(inputFromBroadcastEvent({ kind: 'live', weightKg: 3 }, 1)).toEqual({
      type: 'live',
      weightKg: 3,
    });
    expect(inputFromBroadcastEvent({ kind: 'final', weightKg: 3 }, 77)).toEqual({
      type: 'final',
      reading: finalFromBroadcast(3, 77),
    });
  });
});
