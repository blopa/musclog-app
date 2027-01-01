import Mustache from 'mustache';

import type { PromptLanguage } from '@/constants/promptLanguages';
import { languagePack } from '@/lang/languagePacks';
import { getPromptLanguage } from '@/utils/promptLanguage';

// eslint-disable-next-line no-relative-import-paths/no-relative-import-paths -- jiti, which loads the hand-off contracts for scripts/generate-ai-resources.js, does not apply the @/ alias to a .json import
import texts from '../data/en-US/prompts.json';

export type PromptTexts = typeof texts;

export const englishPrompts = texts;

const textsFor = (language: PromptLanguage): PromptTexts =>
  language === 'en-US' ? texts : languagePack(language).prompts();

export const prompts = Object.defineProperties(
  {},
  Object.fromEntries(
    (Object.keys(texts) as (keyof PromptTexts)[]).map((area) => [
      area,
      { enumerable: true, get: () => textsFor(getPromptLanguage())[area] },
    ])
  )
) as Readonly<PromptTexts>;

export type PromptTemplate = string | readonly string[];

export type PromptVariables = Readonly<Record<string, string | number>>;

const joinLines = (template: PromptTemplate): string =>
  typeof template === 'string' ? template : template.join('\n');

export function promptVariableNames(template: PromptTemplate): string[] {
  return Mustache.parse(joinLines(template))
    .filter(([type]) => type !== 'text')
    .map(([, name]) => name);
}

export function promptText(template: PromptTemplate, variables: PromptVariables = {}): string {
  const missing = promptVariableNames(template).filter((name) => !Object.hasOwn(variables, name));
  if (missing.length > 0) {
    throw new Error(`Prompt text has no value for: ${missing.join(', ')}`);
  }

  return Mustache.render(joinLines(template), variables, undefined, { escape: String });
}
