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
  result: Result | null;
  streak: number;
};
export type BenchSegments = { downEnd: number; holdEnd: number; upEnd: number };
export type Band = { outer: number; inner: number };
export type ThresholdBands = { good: Band; perfect: Band };

export function createRound(now: number, randomQte: number, streak = 0): GameState {
  'worklet';
  const qteMs =
    rules.qteMinMs + (rules.qteMaxMs - rules.qteMinMs) * Math.max(0, Math.min(1, randomQte));

  return {
    phase: 'descending',
    phaseStart: now,
    hitAt: now + qteMs,
    qteMs,
    result: null,
    streak,
  };
}

function judge(delta: number): Result {
  'worklet';
  if (delta <= rules.perfectWindowMs) {
    return 'perfect';
  }

  return delta <= rules.goodWindowMs ? 'good' : 'miss';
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

  const result = judge(Math.abs(now - state.hitAt));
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

export function advance(state: GameState, now: number, randomQte: number): GameState {
  'worklet';
  if (state.phase === 'descending' && state.result && now >= state.hitAt) {
    return { ...state, phase: afterLanding(state.result), phaseStart: state.hitAt };
  }

  if (
    !state.result &&
    (state.phase === 'descending' || state.phase === 'holdAtBottom') &&
    now > state.hitAt + rules.goodWindowMs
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
    return createRound(now, randomQte, state.streak);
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

export function ringScale(state: GameState, now: number): number {
  'worklet';
  const untilHit = state.hitAt - now;
  if (state.result || untilHit > rules.ringLeadMs || -untilHit > rules.goodWindowMs) {
    return 0;
  }

  return 1 + ((rules.ringStartScale - 1) * untilHit) / rules.ringLeadMs;
}

function band(windowMs: number): Band {
  const half = ((rules.ringStartScale - 1) * windowMs) / rules.ringLeadMs;

  return { outer: 1 + half, inner: 1 - half };
}

export function thresholdBands(): ThresholdBands {
  return { good: band(rules.goodWindowMs), perfect: band(rules.perfectWindowMs) };
}
