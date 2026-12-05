import { trainingRules } from '@/utils/rules/training';

import {
  advance,
  benchClockMs,
  createRound,
  press,
  ringScale,
  zoneScales,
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
  expect(ringScale(round, 0)).toBeCloseTo(rules.ringStartScale);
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

test('the threshold zones are exactly where the closing ring is when their window opens', () => {
  const round = createRound(0, 0.3);
  const zones = zoneScales(round);
  expect(ringScale(round, round.hitAt - rules.goodWindowMs)).toBeCloseTo(zones.good);
  expect(ringScale(round, round.hitAt - rules.perfectWindowMs)).toBeCloseTo(zones.perfect);
  expect(zones.good).toBeGreaterThan(zones.perfect);
  expect(zones.perfect).toBeGreaterThan(1);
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
