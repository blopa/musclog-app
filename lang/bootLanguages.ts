import * as Localization from 'expo-localization';

import { parsePublicPath } from '@/components/website/localeRoutes';
import { ONBOARDING_COMPLETED } from '@/constants/misc';

import { loadLanguagePacks, setInitialLanguage } from './languagePacks';

const LANGUAGES = [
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
];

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

export function loadBootLanguages(pathname = window.location.pathname): Promise<void> {
  const language =
    parsePublicPath(pathname).locale?.language ??
    Localization.getLocales().find(({ languageTag }) => LANGUAGES.includes(languageTag))
      ?.languageTag ??
    'en-US';

  setInitialLanguage(language);

  // The app reads every language synchronously (exercise search, catalogue sync, imports).
  return loadLanguagePacks(usesTheApp(pathname) ? LANGUAGES : [language]);
}
