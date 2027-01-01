import encoderRecord from '@/data/voiceRouterModel.json';
import { languagePack } from '@/lang/languagePacks';
import { parseCoachContextHead } from '@/utils/coachContext/head';
import type { VectorIndex } from '@/utils/coachContext/nearestVector';
import { parseVectorIndex } from '@/utils/coachContext/vectorIndexFile';
import { lazyValue } from '@/utils/lazyValue';
import { getPromptLanguage } from '@/utils/promptLanguage';

export type AppHelpCorpus = {
  snippets: { id: string; text: string }[];
  index: VectorIndex;
};

const APP_HELP_FORMAT = 'musclog-app-help';

function readAppHelpCorpus(): AppHelpCorpus | null {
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

export const appHelpTextInPromptLanguage = (id: string, english: string): string =>
  languagePack(getPromptLanguage()).appHelp()[id] ?? english;

function readExerciseVectors(): VectorIndex | null {
  const index = parseVectorIndex(require('@/data/coachExerciseVectors.json'), encoderRecord.sha256);

  return index && index.ids.length > 0 ? index : null;
}

export const coachContextHead = lazyValue(() =>
  parseCoachContextHead(require('@/data/coachContextHead.json'), encoderRecord.sha256)
);

export const exerciseVectors = lazyValue(readExerciseVectors);

export const appHelpCorpus = lazyValue(readAppHelpCorpus);
