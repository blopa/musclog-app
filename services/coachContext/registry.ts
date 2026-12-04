import { retrieveBody } from '@/services/coachContext/body';
import { retrieveFoodHistory } from '@/services/coachContext/foodHistory';
import { retrieveGoals } from '@/services/coachContext/goals';
import { retrieveLiftHistory } from '@/services/coachContext/liftHistory';
import { retrieveMuscleLoad } from '@/services/coachContext/muscleLoad';
import { retrievePlan } from '@/services/coachContext/plan';
import { retrieveRecentTraining } from '@/services/coachContext/recentTraining';
import { retrieveAppHelp } from '@/services/coachContext/retrieveAppHelp';
import { retrieveReviewState } from '@/services/coachContext/reviewState';
import { retrieveTodayFood } from '@/services/coachContext/todayFood';
import type { Retriever } from '@/utils/coachContext/types';
import type { CoachDataLabel } from '@/utils/rules/coach';

export const COACH_RETRIEVERS: Record<CoachDataLabel, Retriever> = {
  today_food: retrieveTodayFood,
  food_history: retrieveFoodHistory,
  lift_history: retrieveLiftHistory,
  recent_training: retrieveRecentTraining,
  muscle_load: retrieveMuscleLoad,
  plan: retrievePlan,
  body: retrieveBody,
  goals: retrieveGoals,
  review_state: retrieveReviewState,
  app_help: retrieveAppHelp,
};
