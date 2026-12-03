import type { VectorIndex } from '@/utils/coachContext/nearestVector';

let cached: Promise<VectorIndex | null> | null = null;

export function loadExerciseVectors(): Promise<VectorIndex | null> {
  cached ??= Promise.resolve(null);

  return cached;
}

export function setExerciseVectorsForTests(index: VectorIndex | null): void {
  cached = Promise.resolve(index);
}

export function resetExerciseVectorsForTests(): void {
  cached = null;
}
