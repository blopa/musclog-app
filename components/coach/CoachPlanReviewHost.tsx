import { MealPlanReviewModal } from '@/components/modals/MealPlanReviewModal';
import { WorkoutPlanReviewModal } from '@/components/modals/WorkoutPlanReviewModal';
import type { ExtendedIMessage } from '@/hooks/useChatMessages';
import type { PreparedMealPlan } from '@/utils/nutritionAI';
import { type PreparedWorkoutPlan, prepareWorkoutPlan } from '@/utils/workoutAI';

export type CoachPlanReviewHostProps = {
  planUnderReview: ExtendedIMessage | null;
  onClose: () => void;
  onSaveWorkoutPlan: (messageId: string, plan: PreparedWorkoutPlan) => Promise<void>;
  onSaveMealPlan: (messageId: string, plan: PreparedMealPlan) => Promise<void>;
};

export function CoachPlanReviewHost({
  planUnderReview,
  onClose,
  onSaveWorkoutPlan,
  onSaveMealPlan,
}: CoachPlanReviewHostProps) {
  if (!planUnderReview) {
    return null;
  }

  if (planUnderReview.workoutPlan?.draft) {
    return (
      <WorkoutPlanReviewModal
        source={planUnderReview.workoutPlan.draft}
        prepare={prepareWorkoutPlan}
        onClose={onClose}
        onSave={(plan) => onSaveWorkoutPlan(String(planUnderReview._id), plan)}
      />
    );
  }

  if (planUnderReview.mealPlan?.draft) {
    return (
      <MealPlanReviewModal
        draft={planUnderReview.mealPlan.draft}
        onClose={onClose}
        onSave={(plan) => onSaveMealPlan(String(planUnderReview._id), plan)}
      />
    );
  }

  return null;
}
