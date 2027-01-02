import 'intl-pluralrules';

import { de as localeDe } from 'date-fns/locale/de';
import { enUS as localeEnUS } from 'date-fns/locale/en-US';
import { es as localeEs } from 'date-fns/locale/es';
import { fr as localeFr } from 'date-fns/locale/fr';
import { it as localeIt } from 'date-fns/locale/it';
import { nl as localeNl } from 'date-fns/locale/nl';
import { pl as localePl } from 'date-fns/locale/pl';
import { ptBR as localePtBR } from 'date-fns/locale/pt-BR';
import { ru as localeRu } from 'date-fns/locale/ru';
import { tr as localeTr } from 'date-fns/locale/tr';
import * as Localization from 'expo-localization';
import i18n, { type BackendModule, type Resource } from 'i18next';
import { initReactI18next } from 'react-i18next';

import { lazyRecord } from '@/utils/lazyRecord';

import { initialLanguage, languagePack, translatedPack } from './loadedPacks';
import { ALL_LANGUAGES_BUNDLED, findLanguagePack, loadLanguagePacks } from './packSource';

export const DE_DE = 'de-DE';
export const EN_US = 'en-US';
export const ES_ES = 'es-ES';
export const FR_FR = 'fr-FR';
export const IT_IT = 'it-IT';
export const NL_NL = 'nl-NL';
export const PL_PL = 'pl-PL';
export const PT_BR = 'pt-BR';
export const RU_RU = 'ru-RU';
export const TR_TR = 'tr-TR';
export const DEFAULT_LANG = EN_US;

const LANGUAGES = [DE_DE, EN_US, ES_ES, FR_FR, IT_IT, NL_NL, PL_PL, PT_BR, RU_RU, TR_TR] as const;

export type LanguageKeys = (typeof LANGUAGES)[number];

function byLanguage<Language extends LanguageKeys, Value>(
  languages: readonly Language[],
  load: (language: Language) => Value
) {
  return lazyRecord(
    Object.fromEntries(languages.map((language) => [language, () => load(language)])) as Record<
      Language,
      () => Value
    >
  );
}

export const EXERCISES_JSON = byLanguage(LANGUAGES, (language) =>
  languagePack(language).exercises()
);

export const WORKOUT_TEMPLATE_COPIES_BY_LOCALE = byLanguage(LANGUAGES, (language) =>
  languagePack(language).workoutTemplates()
);

export const FOUNDATION_FOOD_COPIES_BY_LOCALE = byLanguage(
  LANGUAGES.filter((language) => language !== EN_US),
  (language) => translatedPack(language).foundationFoods()
);

function resourceFor(language: string) {
  const pack = findLanguagePack(language);

  return (pack && { translation: pack.translation() }) as Resource[string];
}

const languagePackBackend: BackendModule = {
  type: 'backend',
  init: () => {},
  read: (language, _namespace, callback) => {
    loadLanguagePacks([language]).then(
      () => callback(null, findLanguagePack(language)?.translation() ?? false),
      (error: Error) => callback(error, false)
    );
  },
};

const resources = byLanguage(LANGUAGES, resourceFor);

export const LOCALE_MAP = {
  [DE_DE]: localeDe,
  [EN_US]: localeEnUS,
  [ES_ES]: localeEs,
  [FR_FR]: localeFr,
  [IT_IT]: localeIt,
  [NL_NL]: localeNl,
  [PL_PL]: localePl,
  [PT_BR]: localePtBR,
  [RU_RU]: localeRu,
  [TR_TR]: localeTr,
};

export const AVAILABLE_LANGUAGES: LanguageKeys[] = [...LANGUAGES];

const systemLocales = Localization.getLocales();

if (!ALL_LANGUAGES_BUNDLED) {
  i18n.use(languagePackBackend);
}

void i18n.use(initReactI18next).init({
  ...(ALL_LANGUAGES_BUNDLED ? {} : { partialBundledLanguages: true, load: 'currentOnly' }),
  debug: __DEV__,
  fallbackLng: DEFAULT_LANG,
  interpolation: {
    escapeValue: false,
  },
  lng:
    initialLanguage() ||
    systemLocales.find((locale) => AVAILABLE_LANGUAGES.includes(locale.languageTag as LanguageKeys))
      ?.languageTag ||
    DEFAULT_LANG,
  resources,
});

export const languageLabels: Record<string, string> = {
  [DE_DE]: i18n.t('untranslated.de-de.name'),
  [EN_US]: i18n.t('untranslated.en-us.name'),
  [ES_ES]: i18n.t('untranslated.es-es.name'),
  [FR_FR]: i18n.t('untranslated.fr-fr.name'),
  [IT_IT]: i18n.t('untranslated.it-it.name'),
  [NL_NL]: i18n.t('untranslated.nl-nl.name'),
  [PL_PL]: i18n.t('untranslated.pl-pl.name'),
  [PT_BR]: i18n.t('untranslated.pt-br.name'),
  [RU_RU]: i18n.t('untranslated.ru-ru.name'),
  [TR_TR]: i18n.t('untranslated.tr-tr.name'),
};

export const LANDING_LANGUAGE_STORAGE_KEY = 'musclog_lang';

// Language multipliers for UI layout calculations based on IBM Globalization Design Guide expansion factors.
export const LANGUAGE_MULTIPLIERS: Record<string, number> = {
  'de-DE': 1.3,
  'es-ES': 1.25,
  'fr-FR': 1.28,
  'it-IT': 1.18,
  'nl-NL': 1.22,
  'pl-PL': 1.2,
  'pt-BR': 1.2,
  'ru-RU': 0.95,
  'tr-TR': 1.2,
};

// Mirror the active language to localStorage so the static landing panel
// (+html.tsx) can pick it up before React boots.
if (typeof window !== 'undefined' && typeof window.localStorage !== 'undefined') {
  i18n.on('languageChanged', (lng) => {
    try {
      window.localStorage.setItem(LANDING_LANGUAGE_STORAGE_KEY, lng);
    } catch (_) {
      // private/storage-full — ignore
    }
  });
}

export default i18n;
