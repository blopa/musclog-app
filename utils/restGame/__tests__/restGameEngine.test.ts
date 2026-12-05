import { advance, benchClockMs, createRound, press, ringScale } from '../restGameEngine';

test('judges timing and advances a miss without ending the game', () => {
  const round = createRound(0, 0, 0, 2);
  expect(ringScale(round, 0)).toBe(0);
  expect(press(round, 2500).result).toBe('perfect');
  expect(press(round, 2650).result).toBe('good');
  expect(press(round, 0).streak).toBe(0);
  const miss = advance(round, 2721, 0, 0);
  expect(miss.result).toBe('miss');
  const up = advance(miss, 3321, 0, 0);
  expect(up.phase).toBe('ascendingSlow');
  expect(benchClockMs(up, 3321, { downEnd: 1176, holdEnd: 1400, upEnd: 2240 })).toBe(1400);
});

test('early taps wait for the bar to reach the bottom', () => {
  const segments = { downEnd: 1176, holdEnd: 1400, upEnd: 2240 };
  const round = createRound(0, 0, 0);
  for (const [time, result, nextPhase] of [
    [1000, 'miss', 'stalled'],
    [2400, 'good', 'ascendingFast'],
  ] as const) {
    const tapped = press(round, time);
    expect(tapped.result).toBe(result);
    expect(tapped.phase).toBe('descending');
    expect(benchClockMs(tapped, time, segments)).toBeCloseTo((segments.downEnd * time) / 2500);
    expect(advance(tapped, 2500, 0, 0).phase).toBe(nextPhase);
  }
});
