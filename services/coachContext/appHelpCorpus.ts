import encoderRecord from '@/data/voiceRouterModel.json';
import type { VectorIndex } from '@/utils/coachContext/nearestVector';
import { parseVectorIndex } from '@/utils/coachContext/vectorIndexFile';

export type AppHelpCorpus = {
  snippets: { id: string; text: string }[];
  index: VectorIndex;
};

const APP_HELP_FORMAT = 'musclog-app-help';

let cached: Promise<AppHelpCorpus | null> | null = null;

function readBundledCorpus(): AppHelpCorpus | null {
  const file = require('@/data/coachAppHelp.json') as {
    format?: string;
    version?: number;
    snippets?: { id: string; text: string }[];
    index?: unknown;
  };
  if (file.format !== APP_HELP_FORMAT || file.version !== 1 || !Array.isArray(file.snippets)) {
    return null;
  }

  const index = parseVectorIndex(file.index, encoderRecord.sha256);
  if (!index || index.ids.length === 0 || index.ids.length !== file.snippets.length) {
    return null;
  }

  return { snippets: file.snippets, index };
}

export function loadAppHelpCorpus(): Promise<AppHelpCorpus | null> {
  cached ??= Promise.resolve().then(readBundledCorpus);

  return cached;
}

export function setAppHelpCorpusForTests(corpus: AppHelpCorpus | null): void {
  cached = Promise.resolve(corpus);
}

export function resetAppHelpCorpusForTests(): void {
  cached = null;
}
