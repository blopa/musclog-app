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
import { zhCN as localeZhCN } from 'date-fns/locale/zh-CN';
import { createInstance } from 'i18next';

import { enUsResources } from '@/lang/enUsResources';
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
export const ZH_CN = 'zh-CN';
export const DEFAULT_LANG = EN_US;

const i18n = createInstance();
void i18n.init({
  lng: 'en-US',
  fallbackLng: 'en-US',
  resources: enUsResources(),
  interpolation: { escapeValue: false },
  initAsync: false,
});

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
  [ZH_CN]: localeZhCN,
};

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
  'zh-CN': 0.55,
};

export type LanguageKeys = keyof typeof LOCALE_MAP;
export const AVAILABLE_LANGUAGES = Object.keys(LOCALE_MAP) as LanguageKeys[];
export const languageLabels: Record<string, string> = {
  'de-DE': 'Deutsch',
  'en-US': 'English',
  'es-ES': 'Español',
  'fr-FR': 'Français',
  'it-IT': 'Italiano',
  'nl-NL': 'Nederlands',
  'pl-PL': 'Polski',
  'pt-BR': 'Português',
  'ru-RU': 'Русский',
  'tr-TR': 'Türkçe',
  'zh-CN': '简体中文',
};
export const LANDING_LANGUAGE_STORAGE_KEY = 'musclog-storybook-lang';
// Catalogue rows are synthetic; use local English text only when code asks for fixture lookup.
export const EXERCISES_JSON = { 'en-US': [] };
export const WORKOUT_TEMPLATE_COPIES_BY_LOCALE = { 'en-US': {} };
export const FOUNDATION_FOOD_COPIES_BY_LOCALE = {};
export default i18n;
