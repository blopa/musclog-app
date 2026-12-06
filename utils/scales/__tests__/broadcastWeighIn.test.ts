import { Buffer } from 'buffer';

import fixture from './fixtures/qnBroadcastFrames.json';
import {
  createWeighInTracker,
  type StabilityRules,
  type TrackerFrame,
  type WeighInEvent,
} from '../broadcastWeighIn';
import { decodeQnBroadcast, type QnBroadcastFrame } from '../qnBroadcast';

type FixtureFrame = {
  atMs: number;
  dataHex: string;
  weightKg: number;
  status: number;
  address: string;
};

const RULES: StabilityRules = {
  steadyFrames: 6,
  steadyMs: 2500,
  settlingMs: 4000,
  newWeighInPauseMs: 10_000,
};

const toFrames = (list: FixtureFrame[]): QnBroadcastFrame[] =>
  list.map((entry) => {
    const frame = decodeQnBroadcast(Uint8Array.from(Buffer.from(entry.dataHex, 'hex')));
    if (!frame) {
      throw new Error(`fixture frame at ${entry.atMs} did not decode`);
    }
    return frame;
  });

const runList = (list: FixtureFrame[]): WeighInEvent[] => {
  const tracker = createWeighInTracker(RULES);
  const events: WeighInEvent[] = [];
  const frames = toFrames(list);
  frames.forEach((frame, index) => {
    const event = tracker.push(frame, list[index].atMs);
    if (event) {
      events.push(event);
    }
  });
  return events;
};

const finals = (events: WeighInEvent[]): WeighInEvent[] =>
  events.filter((event) => event.kind === 'final');

describe('createWeighInTracker', () => {
  it('reports changing live weights in order and exactly one final at the end of the lock', () => {
    const events = runList(fixture.lockSequence);

    const liveWeights = events
      .filter((event) => event.kind === 'live')
      .map((event) => event.weightKg);
    expect(liveWeights).toEqual([7.9, 7.85, 7.8]);
    expect(finals(events)).toEqual([{ kind: 'final', weightKg: 7.8 }]);
    expect(events[events.length - 1]).toEqual({ kind: 'final', weightKg: 7.8 });
  });

  it('ends a short press with live events then idle and no final', () => {
    const events = runList(fixture.shortPress);

    expect(finals(events)).toHaveLength(0);
    expect(events.filter((event) => event.kind === 'live').length).toBeGreaterThan(0);
    expect(events[events.length - 1]).toEqual({ kind: 'idle' });
  });

  it('never reports a final while idling and ramping', () => {
    expect(finals(runList(fixture.idleAndRamp))).toHaveLength(0);
  });

  it('reports a new final for a second weigh-in after idle', () => {
    const tracker = createWeighInTracker(RULES);
    const frames = toFrames(fixture.lockSequence);
    const stableFrame = frames.find((frame) => frame.stable);
    const zeroFrame = toFrames(fixture.shortPress)[6];
    if (!stableFrame) {
      throw new Error('lockSequence has no stable frame');
    }

    expect(tracker.push(stableFrame, 0)).toEqual({ kind: 'final', weightKg: 7.8 });
    expect(tracker.push(zeroFrame, 200)).toEqual({ kind: 'idle' });
    expect(tracker.push(stableFrame, 400)).toEqual({ kind: 'final', weightKg: 7.8 });
  });

  it('forgets an in-progress weigh-in on reset', () => {
    const tracker = createWeighInTracker(RULES);
    const stableFrame = toFrames(fixture.lockSequence).find((frame) => frame.stable);
    if (!stableFrame) {
      throw new Error('lockSequence has no stable frame');
    }

    expect(tracker.push(stableFrame, 0)).toEqual({ kind: 'final', weightKg: 7.8 });
    expect(tracker.push(stableFrame, 100)).toBeNull();
    tracker.reset();
    expect(tracker.push(stableFrame, 200)).toEqual({ kind: 'final', weightKg: 7.8 });
  });
});

const frame = (weightKg: number, stable: boolean | null): TrackerFrame => ({ weightKg, stable });

const feed = (
  tracker: ReturnType<typeof createWeighInTracker>,
  count: number,
  weightKg: number,
  stable: boolean | null,
  startMs: number,
  stepMs: number
): WeighInEvent[] => {
  const events: WeighInEvent[] = [];
  for (let index = 0; index < count; index += 1) {
    const event = tracker.push(frame(weightKg, stable), startMs + index * stepMs);
    if (event) {
      events.push(event);
    }
  }
  return events;
};

describe('createWeighInTracker without a lock flag', () => {
  it('finishes a value that repeats for six frames over the steady time', () => {
    const events = feed(createWeighInTracker(RULES), 8, 72.35, null, 0, 500);

    expect(events.filter((event) => event.kind === 'final')).toEqual([
      { kind: 'final', weightKg: 72.35 },
    ]);
  });

  it('does not finish before the steady time has passed', () => {
    const events = feed(createWeighInTracker(RULES), 8, 72.35, null, 0, 100);

    expect(events.some((event) => event.kind === 'final')).toBe(false);
  });

  it('does not finish a value that keeps changing', () => {
    const tracker = createWeighInTracker(RULES);
    const events: WeighInEvent[] = [];
    for (let index = 0; index < 12; index += 1) {
      const event = tracker.push(frame(72 + index * 0.1, null), index * 500);
      if (event) {
        events.push(event);
      }
    }

    expect(events.some((event) => event.kind === 'final')).toBe(false);
  });

  it('waits the settling time for a scale that says it has not locked', () => {
    const early = feed(createWeighInTracker(RULES), 8, 72.35, false, 0, 400);
    const late = feed(createWeighInTracker(RULES), 10, 72.35, false, 0, 500);

    expect(early.some((event) => event.kind === 'final')).toBe(false);
    expect(late.some((event) => event.kind === 'final')).toBe(true);
  });
});

describe('createWeighInTracker quiet gaps', () => {
  it('counts the same weight after a quiet gap as a new weigh-in', () => {
    const tracker = createWeighInTracker(RULES);

    expect(tracker.push(frame(72.35, true), 0)).toEqual({ kind: 'final', weightKg: 72.35 });
    expect(tracker.push(frame(72.35, true), 500)).toBeNull();
    expect(tracker.push(frame(72.35, true), 10_500)).toEqual({ kind: 'final', weightKg: 72.35 });
  });

  it('keeps repeats of one locked value inside a single weigh-in while the scale keeps talking', () => {
    const tracker = createWeighInTracker(RULES);

    expect(tracker.push(frame(72.35, true), 0)).toEqual({ kind: 'final', weightKg: 72.35 });
    expect(feed(tracker, 30, 72.35, true, 500, 500)).toEqual([]);
  });

  it('drops the frames counted before a pause', () => {
    const tracker = createWeighInTracker(RULES);

    feed(tracker, 5, 72.35, null, 0, 600);
    const events = feed(tracker, 2, 72.35, null, 20_000, 600);

    expect(events.some((event) => event.kind === 'final')).toBe(false);
  });
});
