import type { ThinkingLevel } from './aiThinkingLevel';

export type AiEffort = 'minimal' | 'low' | 'medium' | 'high' | 'max';

export type AiTask = 'chat' | 'extraction' | 'insight' | 'planning';

export const AI_TASK_EFFORT: Record<AiTask, Record<ThinkingLevel, AiEffort>> = {
  chat: { off: 'low', medium: 'high', high: 'high', tokenmaxxing: 'max' },
  extraction: { off: 'minimal', medium: 'medium', high: 'medium', tokenmaxxing: 'high' },
  insight: { off: 'medium', medium: 'high', high: 'high', tokenmaxxing: 'max' },
  planning: { off: 'medium', medium: 'high', high: 'high', tokenmaxxing: 'max' },
};

export type ReasoningEffortValue = 'low' | 'medium' | 'high';

export function reasoningEffortValue(effort: AiEffort): ReasoningEffortValue {
  switch (effort) {
    case 'minimal':
    case 'low':
      return 'low';
    case 'medium':
      return 'medium';
    case 'high':
    case 'max':
      return 'high';
  }
}

export function effortFor(task: AiTask, level: ThinkingLevel): AiEffort {
  return AI_TASK_EFFORT[task][level];
}
