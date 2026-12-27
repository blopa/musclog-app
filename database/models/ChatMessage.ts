import { Model } from '@nozbe/watermelondb';
import { field, writer } from '@nozbe/watermelondb/decorators';

import type { GenerateWorkoutPlanResponse } from '@/utils/coachAI';
import type { CoachContextReport } from '@/utils/coachContext/contextSources';
import type { TrackedMeal, TrackMealIngredient } from '@/utils/coachNutritionTypes';
import type { MealPlanMealSummary, PreparedMealPlan } from '@/utils/nutritionAI';

export type ChatSender = 'user' | 'coach';
export type ChatMessageType = 'text';
export type ChatMessageContext = 'nutrition' | 'exercise' | 'general';

export type ImagePayload = {
  type: 'image';
  image: string;
};

export type WorkoutCompletedPayload = {
  type: 'workoutCompleted';
  workoutLogId: string;
  workoutName: string;
  volume: string;
  duration: string;
  personalRecords: number;
  weightUnit: string;
};

export type WorkoutPlanPayload = {
  type: 'workoutPlan';
  templateIds: string[];
  count: number;
  planId?: string;
  planName?: string;
  draft?: GenerateWorkoutPlanResponse;
};

export type TrackMealPayload = {
  type: 'trackMeal';
  meals: (TrackedMeal & { was_tracked?: boolean })[];
  mealImageUri?: string;
};

export type MealPlanPayload = {
  type: 'mealPlan';
  mealIds: string[];
  count: number;
  meals?: MealPlanMealSummary[];
  draft?: PreparedMealPlan;
};

export type LegacyTrackMealPayload = {
  type: 'trackMeal';
  mealType?: TrackedMeal['mealType'];
  ingredients?: TrackMealIngredient[];
  was_tracked?: boolean;
};

export type WelcomePayload = {
  type: 'welcome';
};

export type CoachContextPayload = CoachContextReport & {
  type: 'coachContext';
};

export type ChatMessagePayload =
  | CoachContextPayload
  | ImagePayload
  | WorkoutCompletedPayload
  | WorkoutPlanPayload
  | TrackMealPayload
  | MealPlanPayload
  | LegacyTrackMealPayload
  | WelcomePayload;

export function isImagePayload(payload: ChatMessagePayload): payload is ImagePayload {
  return payload.type === 'image';
}

export function isWorkoutCompletedPayload(
  payload: ChatMessagePayload
): payload is WorkoutCompletedPayload {
  return payload.type === 'workoutCompleted';
}

export function isWorkoutPlanPayload(payload: ChatMessagePayload): payload is WorkoutPlanPayload {
  return payload.type === 'workoutPlan';
}

export function isMealPlanPayload(payload: ChatMessagePayload): payload is MealPlanPayload {
  return payload.type === 'mealPlan';
}

export function isTrackMealPayload(payload: ChatMessagePayload): payload is TrackMealPayload {
  return payload.type === 'trackMeal' && Array.isArray((payload as TrackMealPayload).meals);
}

export function isLegacyTrackMealPayload(
  payload: ChatMessagePayload
): payload is LegacyTrackMealPayload {
  return payload.type === 'trackMeal' && !Array.isArray((payload as TrackMealPayload).meals);
}

export default class ChatMessage extends Model {
  static table = 'chat_messages';

  static associations = {};

  @field('sender') declare sender: ChatSender;
  @field('message') declare message: string;
  @field('message_type') declare messageType: ChatMessageType;
  @field('context') declare context: ChatMessageContext;
  @field('payload_json') payloadJson?: string;
  @field('summarized_message') summarizedMessage?: string;
  @field('created_at') declare createdAt: number;
  @field('updated_at') declare updatedAt: number;
  @field('deleted_at') deletedAt?: number;

  @writer
  async markAsDeleted(): Promise<void> {
    const now = Date.now();
    await this.update((record) => {
      record.deletedAt = now;
      record.updatedAt = now;
    });
  }
}
