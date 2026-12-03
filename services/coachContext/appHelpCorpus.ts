import type { VectorIndex } from '@/utils/coachContext/nearestVector';

export type AppHelpCorpus = {
  snippets: { id: string; text: string }[];
  index: VectorIndex;
};

let cached: Promise<AppHelpCorpus | null> | null = null;

export function loadAppHelpCorpus(): Promise<AppHelpCorpus | null> {
  cached ??= Promise.resolve(null);

  return cached;
}

export function setAppHelpCorpusForTests(corpus: AppHelpCorpus | null): void {
  cached = Promise.resolve(corpus);
}

export function resetAppHelpCorpusForTests(): void {
  cached = null;
}
