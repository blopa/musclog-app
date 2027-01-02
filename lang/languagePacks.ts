import {
  assertTranslatedPack,
  type LanguagePack,
  type TranslatedLanguagePack,
} from './languagePack';
import { SYNC_PACK_LOADERS } from './syncPackLoaders';

export const ALL_LANGUAGES_BUNDLED: boolean = true;

export const LANGUAGE_TAGS: readonly string[] = Object.keys(SYNC_PACK_LOADERS).sort();

export function findLanguagePack(language: string): LanguagePack | undefined {
  return (SYNC_PACK_LOADERS as Record<string, LanguagePack>)[language];
}

export function languagePack(language: string): LanguagePack {
  const pack = findLanguagePack(language);

  if (!pack) {
    throw new Error(`No language pack for ${language}`);
  }

  return pack;
}

export function translatedPack(language: string): TranslatedLanguagePack {
  return assertTranslatedPack(languagePack(language), language);
}

export function loadLanguagePacks(_languages: readonly string[]): Promise<void> {
  return Promise.resolve();
}

export function setInitialLanguage(_language: string): void {}

export function initialLanguage(): string | undefined {
  return undefined;
}
