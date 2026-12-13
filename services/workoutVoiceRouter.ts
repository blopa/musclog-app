import encoderRecord from '@/data/voiceRouterModel.json';
import { embedVoiceSentence } from '@/services/voiceRouter';
import { lazyValue } from '@/utils/lazyValue';
import { trainingRules } from '@/utils/rules/training';
import {
  classifyWorkoutVoice,
  decideWorkoutVoice,
  parseWorkoutVoiceHead,
  type WorkoutVoiceHead,
} from '@/utils/workoutVoice/head';
import type { WorkoutVoiceCommandClass } from '@/utils/workoutVoice/types';

export const workoutVoiceHead = lazyValue(() =>
  parseWorkoutVoiceHead(require('@/data/workoutVoiceHead.json'), encoderRecord.sha256)
);

export type WorkoutVoiceRoutingResult =
  | { kind: 'workout'; label: WorkoutVoiceCommandClass; probability: number }
  | { kind: 'fallback'; embedding: readonly number[] | null };

export type WorkoutVoiceRouterDeps = {
  head: () => WorkoutVoiceHead | null;
  embed: (sentence: string) => Promise<readonly number[] | null>;
  threshold?: number;
};

const defaultDeps: WorkoutVoiceRouterDeps = {
  head: workoutVoiceHead.get,
  embed: embedVoiceSentence,
};

export function hasWorkoutVoiceHead(
  getHead: () => WorkoutVoiceHead | null = workoutVoiceHead.get
): boolean {
  return getHead() !== null;
}

export async function routeWorkoutVoiceSentence(
  sentence: string,
  deps: WorkoutVoiceRouterDeps = defaultDeps
): Promise<WorkoutVoiceRoutingResult> {
  const head = deps.head();
  if (!head) {
    return { kind: 'fallback', embedding: null };
  }

  const embedding = await deps.embed(sentence);
  if (!embedding) {
    return { kind: 'fallback', embedding: null };
  }

  const route = classifyWorkoutVoice(embedding, head);
  const label = decideWorkoutVoice(
    route,
    deps.threshold ?? trainingRules.workoutVoice.confidenceThreshold
  );
  if (label && route) {
    return { kind: 'workout', label, probability: route.probability };
  }

  return { kind: 'fallback', embedding };
}
