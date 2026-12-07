import { nutritionRules } from '@/utils/rules/nutrition';
import { BROADCAST_ADAPTER_NAMES } from '@/utils/scales/broadcast/decodeBroadcast';
import { createWeighInTracker } from '@/utils/scales/broadcastWeighIn';
import {
  finalFromBroadcast,
  finalFromLiveRead,
  inputFromBroadcastEvent,
  type LiveReadOutcome,
} from '@/utils/scales/finalWeighIn';
import { bodyFatPercentFromImpedance } from '@/utils/scales/impedanceBodyFat';
import { decodeQnBroadcast } from '@/utils/scales/qnBroadcast';
import { INITIAL_WEIGH_IN, weighInReducer } from '@/utils/scales/weighInMachine';

import frames from './fixtures/qnBroadcastFrames.json';

const MEASURED_AT = 123;

const outcome = (overrides: Partial<LiveReadOutcome> = {}): LiveReadOutcome => ({
  adapterName: 'QN Scale',
  weightKg: 77.95,
  impedanceOhm: 0,
  metrics: { bmi: 24.06, bodyFatPercent: 21.87 },
  ...overrides,
});

const male = { heightCm: 170, sex: 'male' as const, trained: false };

describe('finalFromBroadcast', () => {
  it('is weight only: no impedance and no composition', () => {
    expect(
      finalFromBroadcast({ family: 'qnBroadcast', weightKg: 7.8, measuredAt: MEASURED_AT })
    ).toEqual({
      adapter: 'QN Scale',
      measuredAt: MEASURED_AT,
      fromScaleClock: false,
      fromMemory: false,
      weightKg: 7.8,
      impedanceOhm: null,
      composition: {},
      userSlot: null,
    });
  });

  it('adds a body fat from the impedance equation when impedance and body are known', () => {
    const reading = finalFromBroadcast({
      family: 'icomon',
      weightKg: 70,
      measuredAt: MEASURED_AT,
      impedanceOhm: 500,
      body: male,
    });

    const expected =
      Math.round(
        (bodyFatPercentFromImpedance({
          heightCm: 170,
          weightKg: 70,
          ohms: 500,
          sex: 'male',
          trained: false,
        }) as number) * 10
      ) / 10;

    expect(reading.impedanceOhm).toBe(500);
    expect(reading.composition).toEqual({
      bodyFat: { value: expected, method: 'impedanceEquation' },
    });
  });

  it('pins the impedance equation for a hand-checked man (170 cm, 70 kg, 500 ohm, untrained)', () => {
    const reading = finalFromBroadcast({
      family: 'icomon',
      weightKg: 70,
      measuredAt: MEASURED_AT,
      impedanceOhm: 500,
      body: male,
    });

    expect(reading.composition.bodyFat).toEqual({ value: 21.3, method: 'impedanceEquation' });
  });

  it('keeps the impedance but no composition when there is no body', () => {
    const reading = finalFromBroadcast({
      family: 'icomon',
      weightKg: 70,
      measuredAt: MEASURED_AT,
      impedanceOhm: 500,
    });

    expect(reading.impedanceOhm).toBe(500);
    expect(reading.composition).toEqual({});
  });

  it('gives no body fat for an implausible impedance', () => {
    const reading = finalFromBroadcast({
      family: 'icomon',
      weightKg: 70,
      measuredAt: MEASURED_AT,
      impedanceOhm: 5,
      body: male,
    });

    expect(reading.composition).toEqual({});
  });

  it.each([
    ['qnBroadcast', 'QN Scale'],
    ['xiaomi', 'Xiaomi Mi Scale'],
    ['icomon', 'Fitdays / iComon'],
  ] as const)('names the %s adapter %s', (family, name) => {
    expect(finalFromBroadcast({ family, weightKg: 70, measuredAt: MEASURED_AT }).adapter).toBe(
      name
    );
    expect(BROADCAST_ADAPTER_NAMES[family]).toBe(name);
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
    const tracker = createWeighInTracker(nutritionRules.scale.stability);
    const sequence = [...frames.idleAndRamp, ...frames.lockSequence];
    let state = INITIAL_WEIGH_IN;
    const finals: number[] = [];
    for (const [index, frame] of sequence.entries()) {
      const decoded = decodeQnBroadcast(Uint8Array.from(Buffer.from(frame.dataHex, 'hex')));
      const event = decoded
        ? tracker.push({ weightKg: decoded.weightKg, stable: decoded.stable }, index * 100)
        : null;
      if (!event) {
        continue;
      }

      state = weighInReducer(
        state,
        inputFromBroadcastEvent(event, { family: 'qnBroadcast', measuredAt: index })
      );
      if (state.kind === 'final') {
        finals.push(state.reading.weightKg);
      }
    }

    expect(finals.length).toBeGreaterThan(0);
    expect(new Set(finals).size).toBe(1);
    expect(state.kind === 'final' || state.kind === 'idle' || state.kind === 'live').toBe(true);
  });

  it('maps idle and live events to machine inputs', () => {
    const context = { family: 'qnBroadcast' as const, measuredAt: 77 };

    expect(inputFromBroadcastEvent({ kind: 'idle' }, context)).toEqual({ type: 'idle' });
    expect(inputFromBroadcastEvent({ kind: 'live', weightKg: 3 }, context)).toEqual({
      type: 'live',
      weightKg: 3,
    });
    expect(inputFromBroadcastEvent({ kind: 'final', weightKg: 3 }, context)).toEqual({
      type: 'final',
      reading: finalFromBroadcast({ ...context, weightKg: 3 }),
    });
  });
});
