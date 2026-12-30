export const PROMPT_LANGUAGES = ['en-US', 'es-ES'] as const;
export type PromptLanguage = (typeof PROMPT_LANGUAGES)[number];

export const DEFAULT_PROMPT_LANGUAGE: PromptLanguage = 'en-US';

export const PROMPT_LANGUAGE_NAMES: Record<PromptLanguage, string> = {
  'en-US': 'English',
  'es-ES': 'Español',
};

export function parsePromptLanguage(raw: string | null | undefined): PromptLanguage {
  return PROMPT_LANGUAGES.find((language) => language === raw) ?? DEFAULT_PROMPT_LANGUAGE;
}
