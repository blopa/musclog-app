import { ASYNC_PACK_LOADERS } from './asyncPackLoaders';
import type { LanguagePack } from './languagePack';
import english from './packs/en-us';

const loaded: Record<string, LanguagePack> = { 'en-US': english };

export const ALL_LANGUAGES_BUNDLED: boolean = false;

export const LANGUAGE_TAGS: readonly string[] = [
  'en-US',
  ...Object.keys(ASYNC_PACK_LOADERS),
].sort();

export function findLanguagePack(language: string): LanguagePack | undefined {
  return loaded[language];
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
