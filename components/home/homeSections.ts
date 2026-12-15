import type { HomeSummaryCard } from '@/constants/settings';
import { type TrackingFocus, tracksNutrition, tracksWorkouts } from '@/constants/trackingFocus';

export type HomeSummaryKind = 'daily' | 'weekly';

export type HomeSections = {
  food: boolean;
  workouts: boolean;
  summary: HomeSummaryKind;
  steps: boolean;
  fullWorkoutToday: boolean;
  weeklyIncludesFoodStreak: boolean;
  footerCardShowsEaten: boolean;
  needsDailyNutrition: boolean;
};

function summaryFor(focus: TrackingFocus, card: HomeSummaryCard): HomeSummaryKind {
  if (!tracksWorkouts(focus)) {
    return 'daily';
  }

  if (!tracksNutrition(focus)) {
    return 'weekly';
  }

  return card === 'weekly_streak' ? 'weekly' : 'daily';
}

export function homeSections(
  focus: TrackingFocus,
  card: HomeSummaryCard,
  showHomeSteps: boolean
): HomeSections {
  const food = tracksNutrition(focus);
  const summary = summaryFor(focus, card);

  return {
    food,
    workouts: tracksWorkouts(focus),
    summary,
    steps: showHomeSteps,
    fullWorkoutToday: !food,
    weeklyIncludesFoodStreak: food,
    footerCardShowsEaten: !(summary === 'weekly' && food),
    needsDailyNutrition: food && (summary === 'daily' || showHomeSteps),
  };
}
