import {
  parsePromptLanguage,
  PROMPT_LANGUAGE_NAMES,
  PROMPT_LANGUAGES,
} from '@/constants/promptLanguages';
import { SETTINGS } from '@/constants/settingDefinitions';

describe('promptLanguage setting', () => {
  it('has its own key and starts in English', () => {
    expect(SETTINGS.promptLanguage.type).toBe('ai_prompt_language');
    expect(SETTINGS.promptLanguage.defaultValue).toBe('en-US');
  });

  it('round-trips every language, each with a name', () => {
    for (const language of PROMPT_LANGUAGES) {
      expect(SETTINGS.promptLanguage.parse(SETTINGS.promptLanguage.serialize(language))).toBe(
        language
      );
      expect(PROMPT_LANGUAGE_NAMES[language]).toBeTruthy();
    }
  });

  it('reads an unknown or missing value as English', () => {
    for (const raw of ['ja-JP', 'de', 'EN-US', '', null, undefined]) {
      expect(parsePromptLanguage(raw)).toBe('en-US');
    }
  });
});
