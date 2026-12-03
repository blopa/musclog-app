import encoderRecord from '@/data/voiceRouterModel.json';
import type { VectorIndex } from '@/utils/coachContext/nearestVector';
import { parseVectorIndex } from '@/utils/coachContext/vectorIndexFile';

let cached: Promise<VectorIndex | null> | null = null;

function readBundledIndex(): VectorIndex | null {
  const index = parseVectorIndex(require('@/data/coachExerciseVectors.json'), encoderRecord.sha256);

  return index && index.ids.length > 0 ? index : null;
}

export function loadExerciseVectors(): Promise<VectorIndex | null> {
  cached ??= Promise.resolve().then(readBundledIndex);

  return cached;
}

export function setExerciseVectorsForTests(index: VectorIndex | null): void {
  cached = Promise.resolve(index);
}

export function resetExerciseVectorsForTests(): void {
  cached = null;
}
