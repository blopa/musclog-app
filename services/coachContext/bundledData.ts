import type { PromptLanguage } from '@/constants/promptLanguages';
import encoderRecord from '@/data/voiceRouterModel.json';
import { parseCoachContextHead } from '@/utils/coachContext/head';
import type { VectorIndex } from '@/utils/coachContext/nearestVector';
import { parseVectorIndex } from '@/utils/coachContext/vectorIndexFile';
import { lazyRecord } from '@/utils/lazyRecord';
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

type TranslatedAppHelp = Readonly<Record<string, string>>;

const APP_HELP_BY_LANGUAGE = lazyRecord({
  'de-DE': () => require('@/data/de-DE/appHelp.json') as TranslatedAppHelp,
  'en-US': (): TranslatedAppHelp => ({}),
  'es-ES': () => require('@/data/es-ES/appHelp.json') as TranslatedAppHelp,
  'fr-FR': () => require('@/data/fr-FR/appHelp.json') as TranslatedAppHelp,
  'it-IT': () => require('@/data/it-IT/appHelp.json') as TranslatedAppHelp,
  'nl-NL': () => require('@/data/nl-NL/appHelp.json') as TranslatedAppHelp,
  'pl-PL': () => require('@/data/pl-PL/appHelp.json') as TranslatedAppHelp,
  'pt-BR': () => require('@/data/pt-BR/appHelp.json') as TranslatedAppHelp,
  'ru-RU': () => require('@/data/ru-RU/appHelp.json') as TranslatedAppHelp,
  'tr-TR': () => require('@/data/tr-TR/appHelp.json') as TranslatedAppHelp,
  'zh-CN': () => require('@/data/zh-CN/appHelp.json') as TranslatedAppHelp,
} satisfies Record<PromptLanguage, () => TranslatedAppHelp>);

export const appHelpTextInPromptLanguage = (id: string, english: string): string =>
  APP_HELP_BY_LANGUAGE[getPromptLanguage()][id] ?? english;

function readExerciseVectors(): VectorIndex | null {
  const index = parseVectorIndex(require('@/data/coachExerciseVectors.json'), encoderRecord.sha256);

  return index && index.ids.length > 0 ? index : null;
}

export const coachContextHead = lazyValue(() =>
  parseCoachContextHead(require('@/data/coachContextHead.json'), encoderRecord.sha256)
);

export const exerciseVectors = lazyValue(readExerciseVectors);

export const appHelpCorpus = lazyValue(readAppHelpCorpus);
