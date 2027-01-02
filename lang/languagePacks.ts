import {
  assertTranslatedPack,
  type LanguagePack,
  type TranslatedLanguagePack,
} from './languagePack';
import { findLanguagePack } from './packSource';

let bootLanguage: string | undefined;

export function languagePack(language: string): LanguagePack {
  const pack = findLanguagePack(language);

  if (!pack) {
    throw new Error(`The language pack for ${language} is not loaded`);
  }

  return pack;
}

export function translatedPack(language: string): TranslatedLanguagePack {
  return assertTranslatedPack(languagePack(language), language);
}

export function setInitialLanguage(language: string): void {
  bootLanguage = language;
}

export function initialLanguage(): string | undefined {
  return bootLanguage;
}
