import type { Units } from '@/constants/settings';

export const SHOPPING_UNIT_IDS = [
  'g',
  'kg',
  'oz',
  'lb',
  'ml',
  'l',
  'fl_oz',
  'cup',
  'pcs',
  'pack',
  'can',
  'bottle',
  'bunch',
] as const;

export type ShoppingUnit = (typeof SHOPPING_UNIT_IDS)[number];

export const SHOPPING_UNITS: Record<Units, readonly ShoppingUnit[]> = {
  metric: ['g', 'kg', 'ml', 'l', 'pcs', 'pack', 'can', 'bottle', 'bunch'],
  imperial: ['oz', 'lb', 'fl_oz', 'cup', 'g', 'pcs', 'pack', 'can', 'bottle', 'bunch'],
};

export const SHOPPING_UNIT_LABEL_KEYS = {
  g: 'meals.prep.shoppingUnits.g',
  kg: 'meals.prep.shoppingUnits.kg',
  oz: 'meals.prep.shoppingUnits.oz',
  lb: 'meals.prep.shoppingUnits.lb',
  ml: 'meals.prep.shoppingUnits.ml',
  l: 'meals.prep.shoppingUnits.l',
  fl_oz: 'meals.prep.shoppingUnits.fl_oz',
  cup: 'meals.prep.shoppingUnits.cup',
  pcs: 'meals.prep.shoppingUnits.pcs',
  pack: 'meals.prep.shoppingUnits.pack',
  can: 'meals.prep.shoppingUnits.can',
  bottle: 'meals.prep.shoppingUnits.bottle',
  bunch: 'meals.prep.shoppingUnits.bunch',
} as const satisfies Record<ShoppingUnit, `meals.prep.shoppingUnits.${ShoppingUnit}`>;

const SHOPPING_UNIT_ALIASES: Record<string, ShoppingUnit> = {
  gram: 'g',
  grams: 'g',
  kilogram: 'kg',
  kilograms: 'kg',
  kgs: 'kg',
  ounce: 'oz',
  ounces: 'oz',
  lbs: 'lb',
  pound: 'lb',
  pounds: 'lb',
  milliliter: 'ml',
  milliliters: 'ml',
  millilitre: 'ml',
  millilitres: 'ml',
  liter: 'l',
  liters: 'l',
  litre: 'l',
  litres: 'l',
  'fl oz': 'fl_oz',
  'fl. oz.': 'fl_oz',
  floz: 'fl_oz',
  cups: 'cup',
  pc: 'pcs',
  piece: 'pcs',
  pieces: 'pcs',
  unit: 'pcs',
  units: 'pcs',
  item: 'pcs',
  items: 'pcs',
  packs: 'pack',
  pkg: 'pack',
  package: 'pack',
  packages: 'pack',
  cans: 'can',
  tin: 'can',
  tins: 'can',
  bottles: 'bottle',
  bunches: 'bunch',
  gramo: 'g',
  gramos: 'g',
  grama: 'g',
  gramas: 'g',
  gramm: 'g',
  gramme: 'g',
  grammes: 'g',
  grammi: 'g',
  gramy: 'g',
  gramów: 'g',
  г: 'g',
  гр: 'g',
  грамм: 'g',
  граммов: 'g',
  кг: 'kg',
  килограмм: 'kg',
  килограммов: 'kg',
  onza: 'oz',
  onzas: 'oz',
  onça: 'oz',
  onças: 'oz',
  unze: 'oz',
  unzen: 'oz',
  libra: 'lb',
  libras: 'lb',
  pfund: 'lb',
  мл: 'ml',
  mililitro: 'ml',
  mililitros: 'ml',
  litro: 'l',
  litros: 'l',
  litri: 'l',
  литр: 'l',
  литра: 'l',
  литров: 'l',
  л: 'l',
  taza: 'cup',
  tazas: 'cup',
  xícara: 'cup',
  xícaras: 'cup',
  kopje: 'cup',
  kopjes: 'cup',
  tasse: 'cup',
  tassen: 'cup',
  tasses: 'cup',
  tazza: 'cup',
  tazze: 'cup',
  szklanka: 'cup',
  szklanki: 'cup',
  стакан: 'cup',
  стакана: 'cup',
  bardak: 'cup',
  unidad: 'pcs',
  unidades: 'pcs',
  unidade: 'pcs',
  stuk: 'pcs',
  stuks: 'pcs',
  stück: 'pcs',
  pièce: 'pcs',
  pièces: 'pcs',
  pezzo: 'pcs',
  pezzi: 'pcs',
  szt: 'pcs',
  sztuka: 'pcs',
  sztuki: 'pcs',
  шт: 'pcs',
  штука: 'pcs',
  штуки: 'pcs',
  adet: 'pcs',
  paquete: 'pack',
  paquetes: 'pack',
  pacote: 'pack',
  pacotes: 'pack',
  pak: 'pack',
  pakken: 'pack',
  packung: 'pack',
  packungen: 'pack',
  paquet: 'pack',
  paquets: 'pack',
  pacco: 'pack',
  confezione: 'pack',
  opakowanie: 'pack',
  упаковка: 'pack',
  упаковки: 'pack',
  paket: 'pack',
  lata: 'can',
  latas: 'can',
  blik: 'can',
  blikken: 'can',
  dose: 'can',
  dosen: 'can',
  conserve: 'can',
  lattina: 'can',
  lattine: 'can',
  puszka: 'can',
  puszki: 'can',
  банка: 'can',
  банки: 'can',
  kutu: 'can',
  botella: 'bottle',
  botellas: 'bottle',
  garrafa: 'bottle',
  garrafas: 'bottle',
  fles: 'bottle',
  flessen: 'bottle',
  flasche: 'bottle',
  flaschen: 'bottle',
  bouteille: 'bottle',
  bouteilles: 'bottle',
  bottiglia: 'bottle',
  bottiglie: 'bottle',
  butelka: 'bottle',
  butelki: 'bottle',
  бутылка: 'bottle',
  бутылки: 'bottle',
  şişe: 'bottle',
  manojo: 'bunch',
  maço: 'bunch',
  bos: 'bunch',
  bund: 'bunch',
  botte: 'bunch',
  mazzo: 'bunch',
  pęczek: 'bunch',
  пучок: 'bunch',
  demet: 'bunch',
};

export function isShoppingUnit(value: unknown): value is ShoppingUnit {
  return typeof value === 'string' && (SHOPPING_UNIT_IDS as readonly string[]).includes(value);
}

export function defaultShoppingUnit(system: Units): ShoppingUnit {
  return system === 'imperial' ? 'oz' : 'g';
}

export function normalizeShoppingUnit(value: string | null | undefined): ShoppingUnit | undefined {
  if (typeof value !== 'string') {
    return undefined;
  }

  const trimmed = value.trim().toLowerCase();
  if (!trimmed) {
    return undefined;
  }

  if (isShoppingUnit(trimmed)) {
    return trimmed;
  }

  return SHOPPING_UNIT_ALIASES[trimmed];
}

export function shoppingUnitsFor(system: Units, current?: ShoppingUnit): readonly ShoppingUnit[] {
  const base = SHOPPING_UNITS[system];
  if (current && !base.includes(current)) {
    return [...base, current];
  }

  return base;
}

export function isBulkyShoppingUnit(unit: ShoppingUnit): boolean {
  return unit === 'g' || unit === 'ml';
}

export function formatShoppingUnit(unit: string, t: (key: string) => string): string {
  const normalized = normalizeShoppingUnit(unit);
  if (normalized) {
    return t(SHOPPING_UNIT_LABEL_KEYS[normalized]);
  }

  return unit;
}
