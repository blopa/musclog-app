import {
  recommendedComebackWeeks,
  type WorkoutRamp,
  workoutRamp,
} from '@/utils/comeback/comebackProgram';
import type { ComebackAnswers } from '@/utils/comeback/comebackState';

export type PlanWeekRow = {
  week: number;
  sessions: number | null;
  sets: number | null;
  rir: number;
  percent: number;
};

export function planWeeks(
  answers: ComebackAnswers,
  duration = recommendedComebackWeeks(answers)
): PlanWeekRow[] {
  const rows: PlanWeekRow[] = [];
  for (let week = 1; week <= duration; week++) {
    const ramp = workoutRamp(answers, week, duration) as WorkoutRamp;
    rows.push({
      week,
      sessions: answers.daysPerWeek ?? null,
      sets: ramp.maxWorkingSets,
      rir: ramp.targetRir,
      percent: Math.round(ramp.loadFactor * 100),
    });
  }

  return rows;
}

export function showsLongBreakNote(answers: ComebackAnswers): boolean {
  return answers.breakLength === '3to6m' || answers.breakLength === 'over6m';
}

export function hasIfThenCue(answers: ComebackAnswers): boolean {
  return (answers.weekDays?.length ?? 0) > 0;
}

export const COMEBACK_TIME_CHOICES = ['07:00', '12:00', '18:00', '20:00'] as const;
export const DEFAULT_COMEBACK_TIME = '18:00';
