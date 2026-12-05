import { trainingRules } from '@/utils/rules/training';

import {
  advance,
  benchClockMs,
  createRound,
  press,
  ringScale,
  thresholdBands,
} from '../restGameEngine';

const rules = trainingRules.restGame;
const segments = { downEnd: 1176, holdEnd: 1400, upEnd: 2240 };

test('draws the round duration from the rules range', () => {
  expect(createRound(0, 0).qteMs).toBe(rules.qteMinMs);
  expect(createRound(0, 1).qteMs).toBe(rules.qteMaxMs);
  expect(createRound(0, 2).qteMs).toBe(rules.qteMaxMs);
});

test('the closing ring starts large and reaches the target when the bar lands', () => {
  const round = createRound(0, 0.5);
  expect(ringScale(round, round.hitAt - rules.ringLeadMs - 1)).toBe(0);
  expect(ringScale(round, round.hitAt - rules.ringLeadMs)).toBeCloseTo(rules.ringStartScale);
  expect(ringScale(round, round.hitAt)).toBeCloseTo(1);
  expect(ringScale(round, round.hitAt + rules.goodWindowMs + 1)).toBe(0);
});

test('the bar descends over the same time the ring takes to close', () => {
  const round = createRound(0, 0.5);
  expect(benchClockMs(round, 0, segments)).toBe(0);
  expect(benchClockMs(round, round.hitAt, segments)).toBeCloseTo(segments.downEnd);
  expect(benchClockMs(round, round.hitAt / 2, segments)).toBeCloseTo(segments.downEnd / 2);
});

test('judges taps by distance from the landing moment', () => {
  const round = createRound(0, 0.5);
  expect(press(round, round.hitAt).result).toBe('perfect');
  expect(press(round, round.hitAt + rules.perfectWindowMs).result).toBe('perfect');
  expect(press(round, round.hitAt + rules.perfectWindowMs + 1).result).toBe('good');
  expect(press(round, round.hitAt - rules.goodWindowMs).result).toBe('good');
  expect(press(round, round.hitAt - rules.goodWindowMs - 1).result).toBe('miss');
  expect(press(round, round.hitAt + rules.goodWindowMs + 1).result).toBe('miss');
});

test('the threshold bands are exactly where the closing ring is when their window opens', () => {
  const round = createRound(0, 0.3);
  const bands = thresholdBands();
  expect(ringScale(round, round.hitAt - rules.goodWindowMs)).toBeCloseTo(bands.good.outer);
  expect(ringScale(round, round.hitAt + rules.goodWindowMs)).toBeCloseTo(bands.good.inner);
  expect(ringScale(round, round.hitAt - rules.perfectWindowMs)).toBeCloseTo(bands.perfect.outer);
  expect(ringScale(round, round.hitAt + rules.perfectWindowMs)).toBeCloseTo(bands.perfect.inner);
});

test('the good band is wider than the perfect band around the target ring', () => {
  const { good, perfect } = thresholdBands();
  expect(good.outer).toBeGreaterThan(perfect.outer);
  expect(perfect.outer).toBeGreaterThan(1);
  expect(perfect.inner).toBeGreaterThan(good.inner);
  expect(good.inner).toBeGreaterThan(0);
});

test('the threshold bands do not depend on the round duration', () => {
  expect(thresholdBands()).toEqual(thresholdBands());
  const short = createRound(0, 0);
  const long = createRound(0, 1);
  expect(short.qteMs).not.toBe(long.qteMs);
  expect(ringScale(short, short.hitAt - rules.goodWindowMs)).toBeCloseTo(
    ringScale(long, long.hitAt - rules.goodWindowMs)
  );
});

test('a miss makes Loggy struggle at the bottom instead of holding still', () => {
  const round = createRound(0, 0.5);
  const missed = advance(round, round.hitAt + rules.goodWindowMs + 1, 0);
  const samples = Array.from({ length: 40 }, (_, i) =>
    benchClockMs(missed, missed.phaseStart + i * 13, segments)
  );
  samples.forEach((value) => {
    expect(value).toBeGreaterThanOrEqual(segments.holdEnd);
    expect(value).toBeLessThanOrEqual(segments.holdEnd + rules.struggleAmplitudeMs);
  });
  expect(new Set(samples).size).toBeGreaterThan(1);

  const slow = advance(missed, missed.phaseStart + rules.missStallMs, 0);
  const linear = (t: number) =>
    segments.holdEnd + (segments.upEnd - segments.holdEnd) * Math.min(1, t / rules.slowAscentMs);
  const risingSamples = Array.from({ length: 40 }, (_, i) => {
    const now = slow.phaseStart + i * 37;
    return { now, value: benchClockMs(slow, now, segments) };
  });
  risingSamples.forEach(({ value }) => {
    expect(value).toBeGreaterThanOrEqual(segments.holdEnd);
    expect(value).toBeLessThanOrEqual(segments.upEnd);
  });
  expect(
    risingSamples.some(({ now, value }) => Math.abs(value - linear(now - slow.phaseStart)) > 1)
  ).toBe(true);
});

test('a fast ascent after a good hit is the exact linear rise', () => {
  const round = createRound(0, 0.5);
  const hit = press(round, round.hitAt);
  const fraction = 0.4;
  const now = hit.phaseStart + rules.fastAscentMs * fraction;
  expect(hit.phase).toBe('ascendingFast');
  expect(benchClockMs(hit, now, segments)).toBeCloseTo(
    segments.holdEnd + (segments.upEnd - segments.holdEnd) * fraction
  );
});

test('a press before the landing window is a miss, and the bar still lands', () => {
  const round = createRound(0, 0.5);
  const early = press(round, round.hitAt - rules.goodWindowMs - 100);
  expect(early.result).toBe('miss');
  expect(early.streak).toBe(0);
  expect(early.phase).toBe('descending');
  expect(advance(early, round.hitAt, 0).phase).toBe('stalled');
});

test('a good hit lifts the bar fast, and a miss stalls then rises slowly', () => {
  const round = createRound(0, 0.5, 2);
  const hit = press(round, round.hitAt + rules.perfectWindowMs);
  expect(hit.streak).toBe(3);
  expect(hit.phase).toBe('ascendingFast');
  expect(advance(hit, hit.phaseStart + rules.fastAscentMs, 0).phase).toBe('gap');
  expect(rules.fastAscentMs).toBeLessThan(rules.slowAscentMs);

  const missed = advance(round, round.hitAt + rules.goodWindowMs + 1, 0);
  expect(missed.result).toBe('miss');
  expect(missed.streak).toBe(0);
  const rising = advance(missed, missed.phaseStart + rules.missStallMs, 0);
  expect(rising.phase).toBe('ascendingSlow');
});

test('a round with no tap ends as a miss and the next round uses a new duration', () => {
  const round = createRound(0, 0.5);
  const missed = advance(round, round.hitAt + rules.goodWindowMs + 1, 0);
  expect(missed.result).toBe('miss');
  const afterGap = advance(
    advance(missed, missed.phaseStart + rules.missStallMs, 0),
    missed.phaseStart + rules.missStallMs + rules.slowAscentMs,
    0
  );
  expect(afterGap.phase).toBe('gap');
  const next = advance(afterGap, afterGap.phaseStart + rules.gapMs, 1);
  expect(next.phase).toBe('descending');
  expect(next.qteMs).toBe(rules.qteMaxMs);
  expect(next.result).toBeNull();
});
