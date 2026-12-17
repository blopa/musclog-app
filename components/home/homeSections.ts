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

export type HomeLocks = { nutrition: boolean; workout: boolean };

export type LockedArea = keyof HomeLocks;

export type HomeSlot = 'shown' | 'locked' | 'hidden';

export type HomeLockView = {
  showFood: boolean;
  showWorkouts: boolean;
  showComeback: boolean;
  showWorkoutToday: boolean;
  includeFoodStreak: boolean;
  summaryLockedArea: LockedArea | null;
  recentFoods: HomeSlot;
  recentWorkouts: HomeSlot;
};

export function homeLockView(
  sections: HomeSections,
  locks: HomeLocks,
  lockPending: boolean
): HomeLockView {
  const showFood = sections.food && !locks.nutrition;
  const showWorkouts = sections.workouts && !locks.workout;
  const weekly = sections.summary === 'weekly';
  const slot = (shown: boolean, wanted: boolean, summaryOwnsIt: boolean): HomeSlot => {
    if (shown) {
      return 'shown';
    }

    return wanted && summaryOwnsIt && !lockPending ? 'locked' : 'hidden';
  };

  let summaryLockedArea: LockedArea | null = null;
  if (weekly && locks.workout) {
    summaryLockedArea = 'workout';
  } else if (!weekly && locks.nutrition) {
    summaryLockedArea = 'nutrition';
  }

  return {
    showFood,
    showWorkouts,
    showComeback: !locks.workout && !locks.nutrition,
    showWorkoutToday: !locks.workout,
    includeFoodStreak: sections.weeklyIncludesFoodStreak && !locks.nutrition,
    summaryLockedArea,
    recentFoods: slot(showFood, sections.food, weekly),
    recentWorkouts: slot(showWorkouts, sections.workouts, !weekly),
  };
}
