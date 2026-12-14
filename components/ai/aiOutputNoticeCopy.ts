export type AiOutputKind =
  'chat' | 'estimate' | 'mealSave' | 'plan' | 'insight' | 'import' | 'settings';

export const AI_OUTPUT_NOTICE_KEYS: Record<AiOutputKind, string> = {
  chat: 'ai.outputNotice.chat',
  estimate: 'ai.outputNotice.estimate',
  mealSave: 'ai.outputNotice.mealSave',
  plan: 'ai.outputNotice.plan',
  insight: 'ai.outputNotice.insight',
  import: 'ai.outputNotice.import',
  settings: 'ai.outputNotice.settings',
};

export const AI_DISCLAIMER_POINT_KEYS = [
  'ai.disclaimer.points.optional',
  'ai.disclaimer.points.mistakes',
  'ai.disclaimer.points.notAdvice',
  'ai.disclaimer.points.health',
  'ai.disclaimer.points.check',
  'ai.disclaimer.points.edits',
  'ai.disclaimer.points.liability',
] as const;
