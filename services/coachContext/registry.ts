import type { Units } from '@/constants/settings';
import { assembleCoachContext, type AssembledContext } from '@/services/coachContext/assemble';
import { retrieveBody } from '@/services/coachContext/body';
import { resolveExercise } from '@/services/coachContext/exerciseResolver';
import { retrieveFoodHistory } from '@/services/coachContext/foodHistory';
import { retrieveGoals } from '@/services/coachContext/goals';
import { retrieveLiftHistory } from '@/services/coachContext/liftHistory';
import { retrieveMuscleLoad } from '@/services/coachContext/muscleLoad';
import { retrievePlan } from '@/services/coachContext/plan';
import { retrieveRecentTraining } from '@/services/coachContext/recentTraining';
import { retrieveAppHelp } from '@/services/coachContext/retrieveAppHelp';
import { retrieveReviewState } from '@/services/coachContext/reviewState';
import { retrieveTodayFood } from '@/services/coachContext/todayFood';
import { parseDateReference } from '@/utils/coachContext/dates';
import type { CoachDataLabel, RoutingDecision } from '@/utils/coachContext/labels';
import type { Retriever } from '@/utils/coachContext/types';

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

export function routedCoachContext(input: {
  decision: RoutingDecision;
  message: string;
  language: string;
  units: Units;
  budgetChars: number;
  embedding?: readonly number[] | null;
  leavesDevice: boolean;
  now?: Date;
}): Promise<AssembledContext> {
  return assembleCoachContext({
    ...input,
    retrievers: COACH_RETRIEVERS,
    parseDate: parseDateReference,
    resolveExercise,
  });
}
