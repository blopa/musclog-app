export const PROMPT_LANGUAGES = [
  'de-DE',
  'en-US',
  'es-ES',
  'fr-FR',
  'it-IT',
  'nl-NL',
  'pl-PL',
  'pt-BR',
  'ru-RU',
  'tr-TR',
  'zh-CN',
] as const;
export type PromptLanguage = (typeof PROMPT_LANGUAGES)[number];

export const DEFAULT_PROMPT_LANGUAGE: PromptLanguage = 'en-US';

export const PROMPT_LANGUAGE_NAMES: Record<PromptLanguage, string> = {
  'de-DE': 'Deutsch',
  'en-US': 'English',
  'es-ES': 'Español',
  'fr-FR': 'Français',
  'it-IT': 'Italiano',
  'nl-NL': 'Nederlands',
  'pl-PL': 'Polski',
  'pt-BR': 'Português (Brasil)',
  'ru-RU': 'Русский',
  'tr-TR': 'Türkçe',
  'zh-CN': '简体中文',
};

export function parsePromptLanguage(raw: string | null | undefined): PromptLanguage {
  return PROMPT_LANGUAGES.find((language) => language === raw) ?? DEFAULT_PROMPT_LANGUAGE;
}
