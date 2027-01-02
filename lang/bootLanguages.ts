import * as Localization from 'expo-localization';

import { parsePublicPath } from '@/components/website/localeRoutes';

import { setInitialLanguage } from './loadedPacks';
import { LANGUAGE_TAGS, loadLanguagePacks } from './packSource';

const FALLBACK_LANGUAGE = 'en-US';
const BOOT_LANGUAGE_ATTEMPTS = 3;
const BOOT_LANGUAGE_BACKOFF_MS = 300;

type BootLanguageOptions = {
  attempts?: number;
  wait?: (ms: number) => Promise<void>;
};

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function loadWithRetry(
  languages: readonly string[],
  attempts: number,
  wait: (ms: number) => Promise<void>
): Promise<void> {
  for (let attempt = 1; ; attempt += 1) {
    try {
      await loadLanguagePacks(languages);
      return;
    } catch (error) {
      if (attempt >= attempts) {
        throw error;
      }

      await wait(BOOT_LANGUAGE_BACKOFF_MS * attempt);
    }
  }
}

export function loadAllLanguages(options: BootLanguageOptions = {}): Promise<void> {
  const { attempts = BOOT_LANGUAGE_ATTEMPTS, wait = delay } = options;

  return loadWithRetry(LANGUAGE_TAGS, attempts, wait);
}

export async function loadBootLanguages(
  pathname = window.location.pathname,
  options: BootLanguageOptions = {}
): Promise<void> {
  const { attempts = BOOT_LANGUAGE_ATTEMPTS, wait = delay } = options;
  const language =
    parsePublicPath(pathname).locale?.language ??
    Localization.getLocales().find(({ languageTag }) => LANGUAGE_TAGS.includes(languageTag))
      ?.languageTag ??
    FALLBACK_LANGUAGE;

  setInitialLanguage(language);

  try {
    await loadWithRetry([language], attempts, wait);
  } catch (error) {
    console.error('[boot] Failed to load the language, starting in English:', error);
    setInitialLanguage(FALLBACK_LANGUAGE);
  }
}
