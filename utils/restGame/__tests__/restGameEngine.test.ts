import { trainingRules } from '@/utils/rules/training';

import {
  advance,
  benchClockMs,
  createRound,
  press,
  ringOpacity,
  ringScale,
  thresholdBands,
} from '../restGameEngine';

const rules = trainingRules.restGame;
const segments = { downEnd: 1176, holdEnd: 1400, upEnd: 2240 };

const fixed = (value: number) => () => value;

const rolls = (...values: number[]) => {
  let index = 0;
  return () => values[index++ % values.length];
};

test('draws the round duration from the rules range', () => {
  expect(createRound(0, fixed(0)).qteMs).toBe(rules.qteMinMs);
  expect(createRound(0, fixed(1)).qteMs).toBe(rules.qteMaxMs);
  expect(createRound(0, fixed(2)).qteMs).toBe(rules.qteMaxMs);
});

test('a roll of 0 gives the minimum and a roll of 1 gives the maximum for every random value', () => {
  const low = createRound(0, fixed(0));
  expect(low.qteMs).toBe(rules.qteMinMs);
  expect(low.goodWindowMs).toBe(rules.goodWindowMinMs);
  expect(low.leadMs).toBe(rules.ringLeadMinMs);

  const high = createRound(0, fixed(1));
  expect(high.qteMs).toBe(rules.qteMaxMs);
  expect(high.goodWindowMs).toBe(rules.goodWindowMaxMs);
  expect(high.leadMs).toBe(rules.ringLeadMaxMs);
});

test('the rolls are read in the order duration, judging window, ring lead', () => {
  const round = createRound(0, rolls(0.25, 0.5, 0.75));
  expect(round.qteMs).toBeCloseTo(rules.qteMinMs + 0.25 * (rules.qteMaxMs - rules.qteMinMs));
  expect(round.goodWindowMs).toBeCloseTo(
    rules.goodWindowMinMs + 0.5 * (rules.goodWindowMaxMs - rules.goodWindowMinMs)
  );
  expect(round.leadMs).toBeCloseTo(
    rules.ringLeadMinMs + 0.75 * (rules.ringLeadMaxMs - rules.ringLeadMinMs)
  );
});

test('the perfect window is the good window times the perfect share', () => {
  const round = createRound(0, rolls(0.5, 0.8, 0.5));
  expect(round.perfectWindowMs).toBeCloseTo(round.goodWindowMs * rules.perfectShare);
});

test('the ring is hidden until the warn period starts', () => {
  const round = createRound(0, fixed(0.5));
  const warnStart = round.hitAt - round.leadMs - rules.ringWarnMs;
  expect(ringScale(round, warnStart - 1)).toBe(0);
  expect(ringOpacity(round, warnStart - 1)).toBe(0);
});

test('the ring holds at its start scale and fades in halfway through the warn period', () => {
  const round = createRound(0, fixed(0.5));
  const halfway = round.hitAt - round.leadMs - rules.ringWarnMs / 2;
  expect(ringScale(round, halfway)).toBeCloseTo(rules.ringStartScale);
  expect(ringOpacity(round, halfway)).toBeCloseTo(0.5);
  const warnEnd = round.hitAt - round.leadMs;
  expect(ringScale(round, warnEnd - 1)).toBeCloseTo(rules.ringStartScale);
  expect(ringOpacity(round, warnEnd - 1)).toBeCloseTo(1, 2);
});

test('the closing ring starts large at full opacity and reaches the target when the bar lands', () => {
  const round = createRound(0, fixed(0.5));
  expect(ringScale(round, round.hitAt - round.leadMs)).toBeCloseTo(rules.ringStartScale);
  expect(ringOpacity(round, round.hitAt - round.leadMs)).toBe(1);
  expect(ringScale(round, round.hitAt - round.leadMs / 2)).toBeCloseTo(
    1 + (rules.ringStartScale - 1) / 2
  );
  expect(ringScale(round, round.hitAt)).toBeCloseTo(1);
});

test('the ring is gone once its window has passed or the round has a result', () => {
  const round = createRound(0, fixed(0.5));
  expect(ringScale(round, round.hitAt + round.goodWindowMs + 1)).toBe(0);
  expect(ringOpacity(round, round.hitAt + round.goodWindowMs + 1)).toBe(0);
  const pressed = press(round, round.hitAt);
  expect(ringScale(pressed, round.hitAt)).toBe(0);
});

test('the bar descends over the same time the ring takes to close', () => {
  const round = createRound(0, fixed(0.5));
  expect(benchClockMs(round, 0, segments)).toBe(0);
  expect(benchClockMs(round, round.hitAt, segments)).toBeCloseTo(segments.downEnd);
  expect(benchClockMs(round, round.hitAt / 2, segments)).toBeCloseTo(segments.downEnd / 2);
});

test('judges taps by distance from the landing moment using the round window', () => {
  const round = createRound(0, fixed(0.5));
  expect(press(round, round.hitAt).result).toBe('perfect');
  expect(press(round, round.hitAt + round.perfectWindowMs).result).toBe('perfect');
  expect(press(round, round.hitAt + round.perfectWindowMs + 1).result).toBe('good');
  expect(press(round, round.hitAt - round.goodWindowMs).result).toBe('good');
  expect(press(round, round.hitAt - round.goodWindowMs - 1).result).toBe('miss');
  expect(press(round, round.hitAt + round.goodWindowMs + 1).result).toBe('miss');
});

test('a tap is judged by the window of its own round', () => {
  const wide = createRound(0, rolls(0.5, 1, 0));
  const narrow = createRound(0, rolls(0.5, 0, 0));
  const lateTap = wide.hitAt + 200;
  expect(press(wide, lateTap).result).toBe('good');
  expect(press(narrow, narrow.hitAt + 200).result).toBe('miss');
});

test('an untapped round is judged as a miss at the end of its own window', () => {
  const wide = createRound(0, rolls(0.5, 1, 0));
  expect(advance(wide, wide.hitAt + 200, fixed(0)).result).toBeNull();
  const narrow = createRound(0, rolls(0.5, 0, 0));
  const missed = advance(narrow, narrow.hitAt + 200, fixed(0));
  expect(missed.result).toBe('miss');
  expect(missed.phase).toBe('stalled');
});

test('the threshold bands are exactly where the closing ring is when their window opens', () => {
  const round = createRound(0, fixed(0.3));
  const bands = thresholdBands(round);
  expect(ringScale(round, round.hitAt - round.goodWindowMs)).toBeCloseTo(bands.good.outer);
  expect(ringScale(round, round.hitAt + round.goodWindowMs)).toBeCloseTo(bands.good.inner);
  expect(ringScale(round, round.hitAt - round.perfectWindowMs)).toBeCloseTo(bands.perfect.outer);
  expect(ringScale(round, round.hitAt + round.perfectWindowMs)).toBeCloseTo(bands.perfect.inner);
});

test('the good band is wider than the perfect band around the target ring', () => {
  const { good, perfect } = thresholdBands(createRound(0, fixed(0.5)));
  expect(good.outer).toBeGreaterThan(perfect.outer);
  expect(perfect.outer).toBeGreaterThan(1);
  expect(perfect.inner).toBeGreaterThan(good.inner);
  expect(good.inner).toBeGreaterThan(0);
});

test('the widest possible band keeps its inner edge above zero', () => {
  const widest = createRound(0, rolls(0.5, 1, 0));
  expect(widest.leadMs).toBe(rules.ringLeadMinMs);
  expect(widest.goodWindowMs).toBe(rules.goodWindowMaxMs);
  const { good, perfect } = thresholdBands(widest);
  expect(good.inner).toBeGreaterThan(0);
  expect(good.outer).toBeGreaterThan(perfect.outer);
  expect(perfect.inner).toBeGreaterThan(good.inner);
});

test('a round with a short lead and a wide window has a wider good band than a long lead and narrow window', () => {
  const shortLeadWide = createRound(0, rolls(0.5, 1, 0));
  const longLeadNarrow = createRound(0, rolls(0.5, 0, 1));
  expect(shortLeadWide.leadMs).toBeLessThan(longLeadNarrow.leadMs);
  expect(shortLeadWide.goodWindowMs).toBeGreaterThan(longLeadNarrow.goodWindowMs);
  const wideBand = thresholdBands(shortLeadWide).good;
  const narrowBand = thresholdBands(longLeadNarrow).good;
  expect(wideBand.outer - 1).toBeGreaterThan(narrowBand.outer - 1);
  expect(wideBand.outer).not.toBeCloseTo(narrowBand.outer);
});

test('two rounds with different rolls get different lead and window values', () => {
  const first = createRound(0, rolls(0.1, 0.9, 0.2));
  const second = createRound(0, rolls(0.8, 0.1, 0.7));
  expect(first.leadMs).not.toBe(second.leadMs);
  expect(first.goodWindowMs).not.toBe(second.goodWindowMs);
  expect(thresholdBands(first).good).not.toEqual(thresholdBands(second).good);
});

test('a miss makes Loggy struggle at the bottom instead of holding still', () => {
  const round = createRound(0, fixed(0.5));
  const missed = advance(round, round.hitAt + round.goodWindowMs + 1, fixed(0));
  const samples = Array.from({ length: 40 }, (_, i) =>
    benchClockMs(missed, missed.phaseStart + i * 13, segments)
  );
  samples.forEach((value) => {
    expect(value).toBeGreaterThanOrEqual(segments.holdEnd);
    expect(value).toBeLessThanOrEqual(segments.holdEnd + rules.struggleAmplitudeMs);
  });
  expect(new Set(samples).size).toBeGreaterThan(1);

  const slow = advance(missed, missed.phaseStart + rules.missStallMs, fixed(0));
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
  const round = createRound(0, fixed(0.5));
  const hit = press(round, round.hitAt);
  const fraction = 0.4;
  const now = hit.phaseStart + rules.fastAscentMs * fraction;
  expect(hit.phase).toBe('ascendingFast');
  expect(benchClockMs(hit, now, segments)).toBeCloseTo(
    segments.holdEnd + (segments.upEnd - segments.holdEnd) * fraction
  );
});

test('a press before the landing window is a miss, and the bar still lands', () => {
  const round = createRound(0, fixed(0.5));
  const early = press(round, round.hitAt - round.goodWindowMs - 100);
  expect(early.result).toBe('miss');
  expect(early.streak).toBe(0);
  expect(early.phase).toBe('descending');
  expect(advance(early, round.hitAt, fixed(0)).phase).toBe('stalled');
});

test('a good hit lifts the bar fast, and a miss stalls then rises slowly', () => {
  const round = createRound(0, fixed(0.5), 2);
  const hit = press(round, round.hitAt + round.perfectWindowMs);
  expect(hit.streak).toBe(3);
  expect(hit.phase).toBe('ascendingFast');
  expect(advance(hit, hit.phaseStart + rules.fastAscentMs, fixed(0)).phase).toBe('gap');
  expect(rules.fastAscentMs).toBeLessThan(rules.slowAscentMs);

  const missed = advance(round, round.hitAt + round.goodWindowMs + 1, fixed(0));
  expect(missed.result).toBe('miss');
  expect(missed.streak).toBe(0);
  const rising = advance(missed, missed.phaseStart + rules.missStallMs, fixed(0));
  expect(rising.phase).toBe('ascendingSlow');
});

test('a round with no tap ends as a miss and the next round draws fresh values', () => {
  const round = createRound(0, fixed(0.5));
  const missed = advance(round, round.hitAt + round.goodWindowMs + 1, fixed(0));
  expect(missed.result).toBe('miss');
  const afterGap = advance(
    advance(missed, missed.phaseStart + rules.missStallMs, fixed(0)),
    missed.phaseStart + rules.missStallMs + rules.slowAscentMs,
    fixed(0)
  );
  expect(afterGap.phase).toBe('gap');
  const next = advance(afterGap, afterGap.phaseStart + rules.gapMs, fixed(1));
  expect(next.phase).toBe('descending');
  expect(next.qteMs).toBe(rules.qteMaxMs);
  expect(next.goodWindowMs).toBe(rules.goodWindowMaxMs);
  expect(next.leadMs).toBe(rules.ringLeadMaxMs);
  expect(next.result).toBeNull();
});
