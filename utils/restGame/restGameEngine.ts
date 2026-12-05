import { trainingRules } from '@/utils/rules/training';

const rules = trainingRules.restGame;

export type Result = 'perfect' | 'good' | 'miss';
export type Phase =
  'descending' | 'holdAtBottom' | 'ascendingFast' | 'stalled' | 'ascendingSlow' | 'gap';
export type GameState = {
  phase: Phase;
  phaseStart: number;
  hitAt: number;
  qteMs: number;
  leadMs: number;
  goodWindowMs: number;
  perfectWindowMs: number;
  result: Result | null;
  streak: number;
};
export type BenchSegments = { downEnd: number; holdEnd: number; upEnd: number };
export type Band = { outer: number; inner: number };
export type ThresholdBands = { good: Band; perfect: Band };
export type Roll = () => number;

function between(min: number, max: number, roll: Roll): number {
  'worklet';
  return min + (max - min) * Math.max(0, Math.min(1, roll()));
}

export function createRound(now: number, roll: Roll, streak = 0): GameState {
  'worklet';
  const qteMs = between(rules.qteMinMs, rules.qteMaxMs, roll);
  const goodWindowMs = between(rules.goodWindowMinMs, rules.goodWindowMaxMs, roll);

  return {
    phase: 'descending',
    phaseStart: now,
    hitAt: now + qteMs,
    qteMs,
    leadMs: between(rules.ringLeadMinMs, rules.ringLeadMaxMs, roll),
    goodWindowMs,
    perfectWindowMs: goodWindowMs * rules.perfectShare,
    result: null,
    streak,
  };
}

function judge(state: GameState, delta: number): Result {
  'worklet';
  if (delta <= state.perfectWindowMs) {
    return 'perfect';
  }

  return delta <= state.goodWindowMs ? 'good' : 'miss';
}

function afterLanding(result: Result): Phase {
  'worklet';
  return result === 'miss' ? 'stalled' : 'ascendingFast';
}

export function press(state: GameState, now: number): GameState {
  'worklet';
  if (state.result || (state.phase !== 'descending' && state.phase !== 'holdAtBottom')) {
    return state;
  }

  const result = judge(state, Math.abs(now - state.hitAt));
  const beforeHit = now < state.hitAt;

  return {
    ...state,
    result,
    streak: result === 'miss' ? 0 : state.streak + 1,
    phase: beforeHit ? 'descending' : afterLanding(result),
    phaseStart: beforeHit ? state.phaseStart : now,
  };
}

function ascentMs(phase: Phase): number {
  'worklet';
  return phase === 'ascendingFast' ? rules.fastAscentMs : rules.slowAscentMs;
}

export function advance(state: GameState, now: number, roll: Roll): GameState {
  'worklet';
  if (state.phase === 'descending' && state.result && now >= state.hitAt) {
    return { ...state, phase: afterLanding(state.result), phaseStart: state.hitAt };
  }

  if (
    !state.result &&
    (state.phase === 'descending' || state.phase === 'holdAtBottom') &&
    now > state.hitAt + state.goodWindowMs
  ) {
    return press(state, now);
  }

  if (state.phase === 'descending' && now >= state.hitAt) {
    return { ...state, phase: 'holdAtBottom', phaseStart: state.hitAt };
  }

  if (state.phase === 'stalled' && now >= state.phaseStart + rules.missStallMs) {
    return { ...state, phase: 'ascendingSlow', phaseStart: state.phaseStart + rules.missStallMs };
  }

  if (
    (state.phase === 'ascendingFast' || state.phase === 'ascendingSlow') &&
    now >= state.phaseStart + ascentMs(state.phase)
  ) {
    return { ...state, phase: 'gap', phaseStart: now };
  }

  if (state.phase === 'gap' && now >= state.phaseStart + rules.gapMs) {
    return createRound(now, roll, state.streak);
  }

  return state;
}

function struggleMs(state: GameState, now: number): number {
  'worklet';
  const cycle = (now - state.phaseStart) / rules.struggleCycleMs;

  return rules.struggleAmplitudeMs * Math.sin(cycle * 2 * Math.PI);
}

export function benchClockMs(state: GameState, now: number, segments: BenchSegments): number {
  'worklet';
  const progress = (duration: number) =>
    Math.max(0, Math.min(1, (now - state.phaseStart) / duration));

  if (state.phase === 'descending') {
    return segments.downEnd * progress(state.qteMs);
  }

  if (state.phase === 'stalled') {
    return segments.holdEnd + Math.abs(struggleMs(state, now));
  }

  if (state.phase === 'ascendingFast' || state.phase === 'ascendingSlow') {
    const rise =
      segments.holdEnd + (segments.upEnd - segments.holdEnd) * progress(ascentMs(state.phase));
    const shaken = state.phase === 'ascendingSlow' ? rise + struggleMs(state, now) : rise;

    return Math.max(segments.holdEnd, Math.min(segments.upEnd, shaken));
  }

  return state.phase === 'gap' ? segments.upEnd : segments.holdEnd;
}

function ringVisible(state: GameState, now: number): boolean {
  'worklet';
  const untilHit = state.hitAt - now;

  return (
    !state.result && untilHit <= state.leadMs + rules.ringWarnMs && -untilHit <= state.goodWindowMs
  );
}

export function ringScale(state: GameState, now: number): number {
  'worklet';
  if (!ringVisible(state, now)) {
    return 0;
  }

  const untilHit = Math.min(state.hitAt - now, state.leadMs);

  return 1 + ((rules.ringStartScale - 1) * untilHit) / state.leadMs;
}

export function ringOpacity(state: GameState, now: number): number {
  'worklet';
  if (!ringVisible(state, now)) {
    return 0;
  }

  const warned = state.leadMs + rules.ringWarnMs - (state.hitAt - now);

  return Math.min(1, warned / rules.ringWarnMs);
}

function band(state: GameState, windowMs: number): Band {
  const half = ((rules.ringStartScale - 1) * windowMs) / state.leadMs;

  return { outer: 1 + half, inner: 1 - half };
}

export function thresholdBands(state: GameState): ThresholdBands {
  return {
    good: band(state, state.goodWindowMs),
    perfect: band(state, state.perfectWindowMs),
  };
}
