import { trainingRules } from '@/utils/rules/training';

const rules = trainingRules.restGame;
export type Result = 'perfect' | 'good' | 'miss';
export type Phase =
  'descending' | 'holdAtBottom' | 'ascendingFast' | 'stalled' | 'ascendingSlow' | 'gap';
export type GameState = {
  phase: Phase;
  phaseStart: number;
  hitAt: number;
  descentMs: number;
  ringLeadMs: number;
  result: Result | null;
  streak: number;
};
export type BenchSegments = { downEnd: number; holdEnd: number; upEnd: number };

export function createRound(
  now: number,
  randomDescent: number,
  randomLead: number,
  streak = 0
): GameState {
  'worklet';
  const descentMs =
    rules.descentMinMs +
    (rules.descentMaxMs - rules.descentMinMs) * Math.max(0, Math.min(1, randomDescent));
  const ringLeadMs =
    rules.ringLeadMinMs +
    (rules.ringLeadMaxMs - rules.ringLeadMinMs) * Math.max(0, Math.min(1, randomLead));
  return {
    phase: 'descending',
    phaseStart: now,
    hitAt: now + descentMs,
    descentMs,
    ringLeadMs,
    result: null,
    streak,
  };
}
export function press(state: GameState, now: number): GameState {
  'worklet';
  if (state.result || (state.phase !== 'descending' && state.phase !== 'holdAtBottom'))
    return state;
  const delta = Math.abs(now - state.hitAt);
  const result: Result =
    now < state.hitAt - state.ringLeadMs || delta > rules.goodWindowMs
      ? 'miss'
      : delta <= rules.perfectWindowMs
        ? 'perfect'
        : 'good';
  return {
    ...state,
    result,
    streak: result === 'miss' ? 0 : state.streak + 1,
    phase: now < state.hitAt ? 'descending' : result === 'miss' ? 'stalled' : 'ascendingFast',
    phaseStart: now < state.hitAt ? state.phaseStart : now,
  };
}
export function advance(
  state: GameState,
  now: number,
  randomDescent: number,
  randomLead: number
): GameState {
  'worklet';
  if (state.phase === 'descending' && state.result && now >= state.hitAt)
    return {
      ...state,
      phase: state.result === 'miss' ? 'stalled' : 'ascendingFast',
      phaseStart: state.hitAt,
    };
  if (
    !state.result &&
    (state.phase === 'descending' || state.phase === 'holdAtBottom') &&
    now > state.hitAt + rules.goodWindowMs
  )
    return press(state, now);
  if (state.phase === 'descending' && now >= state.hitAt)
    return { ...state, phase: 'holdAtBottom', phaseStart: state.hitAt };
  if (state.phase === 'stalled' && now >= state.phaseStart + rules.missStallMs)
    return { ...state, phase: 'ascendingSlow', phaseStart: state.phaseStart + rules.missStallMs };
  if (
    (state.phase === 'ascendingFast' || state.phase === 'ascendingSlow') &&
    now >=
      state.phaseStart + (state.phase === 'ascendingFast' ? rules.fastAscentMs : rules.slowAscentMs)
  )
    return { ...state, phase: 'gap', phaseStart: now };
  if (state.phase === 'gap' && now >= state.phaseStart + rules.gapMs)
    return createRound(now, randomDescent, randomLead, state.streak);
  return state;
}
export function benchClockMs(state: GameState, now: number, segments: BenchSegments): number {
  'worklet';
  const progress = (duration: number) =>
    Math.max(0, Math.min(1, (now - state.phaseStart) / duration));
  if (state.phase === 'descending') return segments.downEnd * progress(state.descentMs);
  if (state.phase === 'ascendingFast' || state.phase === 'ascendingSlow')
    return (
      segments.holdEnd +
      (segments.upEnd - segments.holdEnd) *
        progress(state.phase === 'ascendingFast' ? rules.fastAscentMs : rules.slowAscentMs)
    );
  return state.phase === 'gap' ? segments.upEnd : segments.holdEnd;
}
export function ringScale(state: GameState, now: number): number {
  'worklet';
  if (state.result || now < state.hitAt - state.ringLeadMs) return 0;
  return 1 + Math.max(0, (state.hitAt - now) / state.ringLeadMs);
}
