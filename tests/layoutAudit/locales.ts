import fs from 'fs';
import path from 'path';

const LOCALES_DIR = path.resolve(process.cwd(), 'lang', 'locales');
const SOURCE_LOCALE_DIRECTORY = 'en-us';
const MIN_SIGNATURE_LENGTH = 8;

export function localeTag(directory: string): string {
  const [language, region] = directory.split('-');
  return region ? `${language}-${region.toUpperCase()}` : language;
}

export function localeDirectory(locale: string): string {
  return locale.toLowerCase();
}

function englishFirst(a: string, b: string): number {
  if (a === 'en-US' || b === 'en-US') {
    return a === 'en-US' ? -1 : 1;
  }

  return a.localeCompare(b);
}

export function bundledLocales(localesDir = LOCALES_DIR): string[] {
  return fs
    .readdirSync(localesDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => localeTag(entry.name))
    .sort(englishFirst);
}

export function resolveLocales(value: string | undefined, localesDir = LOCALES_DIR): string[] {
  const requested = (value ?? 'all')
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean);
  const expanded = requested.flatMap((part) =>
    part === 'all' ? bundledLocales(localesDir) : [part]
  );
  return [...new Set(expanded)];
}

function flattenStrings(value: unknown, into: string[] = []): string[] {
  if (typeof value === 'string') {
    into.push(value);
  } else if (value && typeof value === 'object') {
    Object.values(value).forEach((child) => flattenStrings(child, into));
  }

  return into;
}

function localeStrings(directory: string, localesDir: string): string[] {
  const folder = path.join(localesDir, directory);
  return fs
    .readdirSync(folder)
    .filter((file) => file.endsWith('.json') && file !== 'untranslated.json')
    .flatMap((file) =>
      flattenStrings(JSON.parse(fs.readFileSync(path.join(folder, file), 'utf8')))
    );
}

export function localeSignatures(locale: string, localesDir = LOCALES_DIR): string[] {
  const directory = localeDirectory(locale);
  if (directory === SOURCE_LOCALE_DIRECTORY || !fs.existsSync(path.join(localesDir, directory))) {
    return [];
  }

  const english = new Set(localeStrings(SOURCE_LOCALE_DIRECTORY, localesDir));
  return [
    ...new Set(
      localeStrings(directory, localesDir).filter(
        (text) =>
          text.length >= MIN_SIGNATURE_LENGTH &&
          !english.has(text) &&
          !text.includes('{{') &&
          !text.includes('\n')
      )
    ),
  ];
}

export function showsLocale(visibleText: string, signatures: string[]): boolean {
  return signatures.length === 0 || signatures.some((signature) => visibleText.includes(signature));
}
