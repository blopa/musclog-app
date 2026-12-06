import { Buffer } from 'buffer';

import fixture from './fixtures/qnBroadcastFrames.json';
import { createWeighInTracker, type WeighInEvent } from '../broadcastWeighIn';
import { decodeQnBroadcast, type QnBroadcastFrame } from '../qnBroadcast';

type FixtureFrame = {
  atMs: number;
  dataHex: string;
  weightKg: number;
  status: number;
  address: string;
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
  const tracker = createWeighInTracker();
  const events: WeighInEvent[] = [];
  for (const frame of toFrames(list)) {
    const event = tracker.push(frame);
    if (event) {
      events.push(event);
    }
  }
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
    const tracker = createWeighInTracker();
    const frames = toFrames(fixture.lockSequence);
    const stableFrame = frames.find((frame) => frame.stable);
    const zeroFrame = toFrames(fixture.shortPress)[6];
    if (!stableFrame) {
      throw new Error('lockSequence has no stable frame');
    }

    expect(tracker.push(stableFrame)).toEqual({ kind: 'final', weightKg: 7.8 });
    expect(tracker.push(zeroFrame)).toEqual({ kind: 'idle' });
    expect(tracker.push(stableFrame)).toEqual({ kind: 'final', weightKg: 7.8 });
  });

  it('forgets an in-progress weigh-in on reset', () => {
    const tracker = createWeighInTracker();
    const stableFrame = toFrames(fixture.lockSequence).find((frame) => frame.stable);
    if (!stableFrame) {
      throw new Error('lockSequence has no stable frame');
    }

    expect(tracker.push(stableFrame)).toEqual({ kind: 'final', weightKg: 7.8 });
    expect(tracker.push(stableFrame)).toBeNull();
    tracker.reset();
    expect(tracker.push(stableFrame)).toEqual({ kind: 'final', weightKg: 7.8 });
  });
});
