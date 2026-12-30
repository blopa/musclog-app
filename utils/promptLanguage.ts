import { DEFAULT_PROMPT_LANGUAGE, type PromptLanguage } from '@/constants/promptLanguages';

let promptLanguage: PromptLanguage = DEFAULT_PROMPT_LANGUAGE;

export const getPromptLanguage = (): PromptLanguage => promptLanguage;

export function setPromptLanguage(language: PromptLanguage): void {
  promptLanguage = language;
}
