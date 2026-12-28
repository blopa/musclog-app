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

export function cnfFoodNames(language: FoodTableLanguage): FoodNames[] {
  const { segments, names, aliases } = FILES[language]();
  const listed = segments ? FILES.en().names : names;

  return Object.entries(listed).map(([code, value]) => {
    const full = segments ? (names[code] ?? composeFoodName([value].flat()[0], segments)) : value;

    return { code: Number(code), names: [full].flat(), aliases: [aliases[code] ?? []].flat() };
  });
}
