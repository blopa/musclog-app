import type { FoodTableLanguage } from './foodTableMatch';

type ByFoodCode = Readonly<Record<string, string | readonly string[]>>;

type NamesFile = { names: ByFoodCode; aliases: ByFoodCode };

export type FoodNames = { code: number; names: string[]; aliases: string[] };

const NAMES_BY_LANGUAGE: Partial<Record<FoodTableLanguage, () => NamesFile>> = {
  en: () => require('@/data/cnfFoodNamesEnUs.json'),
  fr: () => require('@/data/cnfFoodNamesFrFr.json'),
};

export function cnfFoodNames(language: FoodTableLanguage): FoodNames[] | null {
  const file = NAMES_BY_LANGUAGE[language]?.();
  if (!file) {
    return null;
  }

  const { names, aliases } = file;

  return Object.entries(names).map(([code, full]) => ({
    code: Number(code),
    names: [full].flat(),
    aliases: [aliases[code] ?? []].flat(),
  }));
}
