export const CHAT_INTENTION_KEY = 'chatIntention';

export const CONVERSATION_CONTEXTS = ['general', 'exercise', 'nutrition'] as const;

export type ConversationContext = (typeof CONVERSATION_CONTEXTS)[number];

export const GENERATE_MY_WORKOUTS = 'GENERATE_MY_WORKOUTS';

export const CANCEL_GENERATE_MY_WORKOUTS = 'CANCEL_GENERATE_MY_WORKOUTS';

export const GET_WORKOUT_FEEDBACK = 'GET_WORKOUT_FEEDBACK';

export const ANALYZE_PROGRESS = 'ANALYZE_PROGRESS';

export const NUTRITION_CHECK = 'NUTRITION_CHECK';

export const TRACK_MEAL = 'TRACK_MEAL';

export const GENERATE_MEAL_PLAN = 'GENERATE_MEAL_PLAN';

export const CHAT_INTENTIONS = [
  GENERATE_MY_WORKOUTS,
  GENERATE_MEAL_PLAN,
  ANALYZE_PROGRESS,
  TRACK_MEAL,
  NUTRITION_CHECK,
] as const;

export type ChatIntention = (typeof CHAT_INTENTIONS)[number];

export const parseChatIntention = (value: null | string): ChatIntention | null =>
  CHAT_INTENTIONS.includes(value as ChatIntention) ? (value as ChatIntention) : null;
