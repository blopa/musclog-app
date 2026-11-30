import {
  ClipboardList,
  type LucideIcon,
  PlusCircle,
  TrendingUp,
  UtensilsCrossed,
} from 'lucide-react-native';

import {
  ANALYZE_PROGRESS,
  type ChatIntention,
  GENERATE_MEAL_PLAN,
  GENERATE_MY_WORKOUTS,
  NUTRITION_CHECK,
  TRACK_MEAL,
} from '@/constants/chat';
import type { Theme } from '@/theme';

export type CoachIntentionConfig = {
  idPrefix: string;
  promptKey: string;
  icon: LucideIcon;
  iconColor: (theme: Theme) => string;
  labelKey: string;
  bannerLabelKey: string;
};

export const COACH_INTENTIONS: Record<ChatIntention, CoachIntentionConfig> = {
  [GENERATE_MY_WORKOUTS]: {
    idPrefix: 'pending-workout-gen',
    promptKey: 'coach.workoutGenerationPrompt',
    icon: PlusCircle,
    iconColor: (theme) => theme.colors.accent.primary,
    labelKey: 'coach.actions.createWorkout',
    bannerLabelKey: 'coach.actions.workoutGen',
  },
  [GENERATE_MEAL_PLAN]: {
    idPrefix: 'pending-meal-plan-gen',
    promptKey: 'coach.mealPlanPrompt',
    icon: ClipboardList,
    iconColor: (theme) => theme.colors.status.success,
    labelKey: 'coach.actions.mealPlan',
    bannerLabelKey: 'coach.actions.mealPlan',
  },
  [ANALYZE_PROGRESS]: {
    idPrefix: 'pending-analyze-progress',
    promptKey: 'coach.analyzeProgressPrompt',
    icon: TrendingUp,
    iconColor: (theme) => theme.colors.status.info,
    labelKey: 'coach.actions.analyzeProgress',
    bannerLabelKey: 'coach.actions.analyzeProgress',
  },
  [TRACK_MEAL]: {
    idPrefix: 'pending-track-meal',
    promptKey: 'coach.trackMealPrompt',
    icon: UtensilsCrossed,
    iconColor: (theme) => theme.colors.accent.primary,
    labelKey: 'coach.actions.trackMeal',
    bannerLabelKey: 'coach.actions.trackMeal',
  },
  [NUTRITION_CHECK]: {
    idPrefix: 'pending-nutrition-check',
    promptKey: 'coach.nutritionCheckPrompt',
    icon: UtensilsCrossed,
    iconColor: (theme) => theme.colors.status.warning,
    labelKey: 'coach.actions.nutritionCheck',
    bannerLabelKey: 'coach.actions.nutritionCheck',
  },
};

export const ON_DEVICE_INTENTIONS: Record<ChatIntention, boolean> = {
  [GENERATE_MY_WORKOUTS]: false,
  [GENERATE_MEAL_PLAN]: false,
  [ANALYZE_PROGRESS]: true,
  [TRACK_MEAL]: true,
  [NUTRITION_CHECK]: true,
};

export function intentionNeedsCloudAi(intention: ChatIntention, provider: string): boolean {
  return provider === 'on-device' && !ON_DEVICE_INTENTIONS[intention];
}
