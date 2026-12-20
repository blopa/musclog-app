import { closedComebackWeeks, comebackWeekGoal } from '@/utils/comeback/adaptiveComeback';
import {
  COMEBACK_FEELS,
  type ComebackFeel,
  type ComebackState,
  parseComebackState,
} from '@/utils/comeback/comebackState';
import { isRecord } from '@/utils/isRecord';

export type RunningComeback = ComebackState & { startedAt: number };

function legacyFeels(checkpoints: unknown): Map<number, ComebackFeel> {
  const feels = new Map<number, ComebackFeel>();
  for (const entry of Array.isArray(checkpoints) ? checkpoints : []) {
    const feel = isRecord(entry)
      ? COMEBACK_FEELS.find((candidate) => candidate === entry['feel'])
      : undefined;
    if (isRecord(entry) && typeof entry['week'] === 'number' && feel) {
      feels.set(entry['week'], feel);
    }
  }

  return feels;
}

export function upgradeLegacyComeback(raw: string, now: number): RunningComeback | null {
  let legacy: unknown;
  try {
    legacy = JSON.parse(raw);
  } catch {
    return null;
  }

  if (!isRecord(legacy) || 'adaptive' in legacy) {
    return null;
  }

  const state = parseComebackState(raw);
  const { startedAt } = state;
  if (state.status !== 'active' || startedAt === null || state.endedAt !== null) {
    return null;
  }

  const shift = legacy['weekShift'];
  const weekShift =
    typeof shift === 'number' && Number.isFinite(shift) ? Math.max(0, Math.round(shift)) : 0;
  const feels = legacyFeels(legacy['checkpoints']);
  const { durationWeeks } = state.adaptive;
  const reached = Math.min(closedComebackWeeks(state, now), durationWeeks + weekShift);
  const outcomes = Array.from({ length: reached }, (_, index) => {
    const calendarWeek = index + 1;
    const feel = feels.get(calendarWeek);
    return {
      calendarWeek,
      ...comebackWeekGoal(state),
      done: 0,
      attendanceCredited: calendarWeek > weekShift,
      ...(feel ? { feel } : {}),
    };
  });

  return { ...state, startedAt, adaptive: { durationWeeks, outcomes } };
}
