import type { LanguagePack } from './languagePack';
import { SYNC_PACK_LOADERS } from './syncPackLoaders';

export const ALL_LANGUAGES_BUNDLED: boolean = true;

export const LANGUAGE_TAGS: readonly string[] = Object.keys(SYNC_PACK_LOADERS).sort();

export function findLanguagePack(language: string): LanguagePack | undefined {
  return (SYNC_PACK_LOADERS as Record<string, LanguagePack>)[language];
}

export function loadLanguagePacks(_languages: readonly string[]): Promise<void> {
  return Promise.resolve();
}
