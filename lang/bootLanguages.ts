import * as Localization from 'expo-localization';

import { parsePublicPath } from '@/components/website/localeRoutes';
import { ONBOARDING_COMPLETED } from '@/constants/misc';

import { setInitialLanguage } from './languagePacks';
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

function usesTheApp(pathname: string): boolean {
  if (pathname === '/app' || pathname.startsWith('/app/')) {
    return true;
  }

  try {
    return window.localStorage.getItem(ONBOARDING_COMPLETED) === 'true';
  } catch {
    return false;
  }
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
  const theApp = usesTheApp(pathname);

  setInitialLanguage(language);

  try {
    await loadWithRetry(theApp ? LANGUAGE_TAGS : [language], attempts, wait);
  } catch (error) {
    if (theApp) {
      throw error;
    }

    console.error('[boot] Failed to load the language, starting in English:', error);
    setInitialLanguage(FALLBACK_LANGUAGE);
  }
}
