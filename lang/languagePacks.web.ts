import { ASYNC_PACK_LOADERS } from './asyncPackLoaders';
import {
  assertTranslatedPack,
  type LanguagePack,
  type TranslatedLanguagePack,
} from './languagePack';
import english from './packs/en-us';

const loaded: Record<string, LanguagePack> = { 'en-US': english };
let bootLanguage: string | undefined;

export const ALL_LANGUAGES_BUNDLED: boolean = false;

export const LANGUAGE_TAGS: readonly string[] = [
  'en-US',
  ...Object.keys(ASYNC_PACK_LOADERS),
].sort();

export function findLanguagePack(language: string): LanguagePack | undefined {
  return loaded[language];
}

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

export async function loadLanguagePacks(languages: readonly string[]): Promise<void> {
  await Promise.all(
    languages
      .filter((language) => !loaded[language] && ASYNC_PACK_LOADERS[language])
      .map(async (language) => {
        loaded[language] = (await ASYNC_PACK_LOADERS[language]()).default;
      })
  );
}

export function setInitialLanguage(language: string): void {
  bootLanguage = language;
}

export function initialLanguage(): string | undefined {
  return bootLanguage;
}
