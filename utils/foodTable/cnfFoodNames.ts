import { composeFoodName } from './composeFoodName';
import type { FoodTableLanguage } from './foodTableMatch';

type ByFoodCode = Readonly<Record<string, string | readonly string[]>>;

type NamesFile = {
  segments?: Readonly<Record<string, string>>;
  names: ByFoodCode;
  aliases: ByFoodCode;
};

export type FoodNames = { code: number; names: string[]; aliases: string[] };

const FILES: Record<FoodTableLanguage, () => NamesFile> = {
  en: () => require('@/data/cnfFoodNamesEnUs.json'),
  es: () => require('@/data/cnfFoodNamesEsEs.json'),
  nl: () => require('@/data/cnfFoodNamesNlNl.json'),
  pt: () => require('@/data/cnfFoodNamesPtBr.json'),
  ru: () => require('@/data/cnfFoodNamesRuRu.json'),
  de: () => require('@/data/cnfFoodNamesDeDe.json'),
  fr: () => require('@/data/cnfFoodNamesFrFr.json'),
  it: () => require('@/data/cnfFoodNamesItIt.json'),
  pl: () => require('@/data/cnfFoodNamesPlPl.json'),
  tr: () => require('@/data/cnfFoodNamesTrTr.json'),
};

const listedIn = (file: NamesFile): ByFoodCode => (file.segments ? FILES.en() : file).names;

const fullName = ({ segments, names }: NamesFile, code: string, listed: ByFoodCode[string]) =>
  segments ? (names[code] ?? composeFoodName([listed].flat()[0], segments)) : listed;

export function cnfFoodNames(language: FoodTableLanguage): FoodNames[] {
  const file = FILES[language]();

  return Object.entries(listedIn(file)).map(([code, listed]) => ({
    code: Number(code),
    names: [fullName(file, code, listed)].flat(),
    aliases: [file.aliases[code] ?? []].flat(),
  }));
}

export function foodTableName(code: number, language: FoodTableLanguage): string | undefined {
  const file = FILES[language]();
  const listed = listedIn(file)[code];

  return listed === undefined ? undefined : [fullName(file, String(code), listed)].flat()[0];
}

export function foodTableLanguage(locale: string | undefined): FoodTableLanguage {
  const [language] = (locale ?? '').split('-');

  return language in FILES ? (language as FoodTableLanguage) : 'en';
}
