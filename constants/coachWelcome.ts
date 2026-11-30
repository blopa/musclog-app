import type { ChatMessageContext } from '@/database/models/ChatMessage';

export const COACH_WELCOME_KEYS = {
  general: 'coach.welcomeMessage',
  exercise: 'coach.welcomeMessageExercise',
  nutrition: 'coach.welcomeMessageNutrition',
} as const satisfies Record<ChatMessageContext, string>;

export const COACH_WELCOME_PAYLOAD_JSON = JSON.stringify({ type: 'welcome' });
