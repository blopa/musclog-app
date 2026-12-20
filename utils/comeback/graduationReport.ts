import { tracksNutrition, tracksWorkouts } from '@/constants/trackingFocus';
import { completedComebackWeeks, outcomeAdvances } from '@/utils/comeback/comebackProgram';
import type { ComebackState } from '@/utils/comeback/comebackState';
import type { WorkoutSessionVariant } from '@/utils/shortSession';

export type GraduationWorkout = {
  startedAt: number;
  completedAt?: number | null;
  sessionVariant?: WorkoutSessionVariant | null;
};

export function buildGraduationReport(
  state: ComebackState,
  workouts: readonly GraduationWorkout[],
  foodDays: number,
  now: number
) {
  const end = state.endedAt ?? now;
  const completed = workouts.filter(
    (log) =>
      state.startedAt !== null &&
      log.completedAt != null &&
      log.completedAt >= state.startedAt &&
      log.completedAt <= end
  );
  return {
    includesWorkouts: tracksWorkouts(state.track),
    includesNutrition: tracksNutrition(state.track),
    workouts: completed.length,
    shortWorkouts: completed.filter((log) => log.sessionVariant != null).length,
    trainingMinutes: Math.round(
      completed.reduce(
        (sum, log) => sum + Math.max(0, (log.completedAt ?? log.startedAt) - log.startedAt),
        0
      ) / 60000
    ),
    foodDays,
    attendanceWeeks: state.adaptive.outcomes.filter(outcomeAdvances).length,
    programWeeks: completedComebackWeeks(state),
  };
}

export type GraduationReport = ReturnType<typeof buildGraduationReport>;
