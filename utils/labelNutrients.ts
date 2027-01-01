import {
  CALORIES_FOR_CARBS,
  CALORIES_FOR_FAT,
  CALORIES_FOR_FIBER,
  CALORIES_FOR_POLYOLS,
  CALORIES_FOR_PROTEIN,
} from '@/constants/nutrition';
import type { LabelEnergyUnitChoice } from '@/constants/settings';
import type { MacroEstimate } from '@/utils/coachNutritionTypes';
import { MILLIGRAMS_PER_GRAM, SALT_G_PER_SODIUM_G } from '@/utils/gramUnits';
import { isSamePrintedEnergy, printedEnergies, type PrintedEnergy } from '@/utils/labelEnergy';
import { type LabelRow, type LabelTable, namesRow, readTable } from '@/utils/labelTable';
import { columnWeights, printsWeight } from '@/utils/labelWeight';
import { nutritionRules } from '@/utils/rules/nutrition';

export type PrintedLabel = Partial<Omit<MacroEstimate, 'name' | 'barcode'>> & {
  isPerServing?: boolean;
};
export type LabelText = { text: string; rows: string };

type Macros = { fat: number; carbs: number; protein: number; fiber: number };
type ModelReading = Macros & { kcal: number; grams: number };
type Place = { table: LabelTable; column: number; block: number };
type Option = { value: number; block?: number };
const RANK_ORDER = [
  'fromModel',
  'notPer100g',
  'offUnitColumn',
  'mixedBlocks',
  'column',
  'layout',
  'gap',
] as const;

type Rank = Record<(typeof RANK_ORDER)[number], number>;

type Reading = {
  macros: Omit<Macros, 'fiber'> & { fiber?: number };
  energy: PrintedEnergy;
  grams: number;
  isPerServing: boolean;
  place: Place;
  rank: Rank;
};

const { energyToleranceShare, energyToleranceKcal } = nutritionRules.labelCheck;
const { massToleranceShare, massSlackG } = nutritionRules.mealPlausibility;
const MACRO_ROWS = ['fat', 'carbohydrate', 'protein'] as const;

const macroWidths = (table: LabelTable) =>
  MACRO_ROWS.flatMap((row) => (table.get(row) ?? []).map(({ length }) => length));

const valuesOf = (
  table: LabelTable,
  row: LabelRow,
  column: number,
  minWidth = 0
): Required<Option>[] =>
  (table.get(row) ?? []).flatMap((amounts, block) =>
    amounts.length >= minWidth && column < amounts.length ? [{ value: amounts[column], block }] : []
  );

const withModel = (printed: Option[], value: number | undefined): Option[] =>
  value === undefined || printed.some((option) => option.value === value)
    ? printed
    : [...printed, { value }];

const fitsWeight = ({ fat, carbs, protein, fiber }: Macros, grams: number): boolean =>
  fat + protein + Math.max(carbs, fiber) <= grams * (1 + massToleranceShare) + massSlackG;

function energyGap({ fat, carbs, protein, fiber }: Macros, polyols: number, kcal: number): number {
  const base = CALORIES_FOR_FAT * fat + CALORIES_FOR_CARBS * carbs + CALORIES_FOR_PROTEIN * protein;
  const fromFiber = CALORIES_FOR_FIBER * fiber;
  const lessInPolyols = (CALORIES_FOR_CARBS - CALORIES_FOR_POLYOLS) * polyols;

  return Math.min(
    ...[fromFiber, -fromFiber].flatMap((extra) =>
      [0, lessInPolyols].map((less) => Math.abs(base + extra - less - kcal))
    )
  );
}

function readingsIn(
  table: LabelTable,
  layout: number,
  model: ModelReading | undefined,
  energies: PrintedEnergy[],
  weightOf: ReturnType<typeof columnWeights>
): Reading[] {
  const readings: Reading[] = [];
  const check = (column: number, options: Record<keyof Macros, Option>) => {
    const { fat, carbs, protein, fiber } = options;
    const macros = {
      fat: fat.value,
      carbs: carbs.value,
      protein: protein.value,
      fiber: fiber.value,
    };
    const blocks = [fat, carbs, protein, fiber].flatMap(({ block }) => block ?? []);
    const fromModel = [fat, carbs, protein].filter(({ block }) => block === undefined).length;
    if (fromModel === MACRO_ROWS.length - 1) {
      return;
    }

    const polyols = valuesOf(table, 'polyols', column)[0]?.value ?? 0;
    for (const energy of energies) {
      const gap = energyGap(macros, polyols, energy.kcal);
      const { grams, isPerServing } = weightOf(energy.kcal, column);
      const tolerance = Math.max(energyToleranceKcal, energyToleranceShare * energy.kcal);
      if (gap <= tolerance && fitsWeight(macros, grams)) {
        const sameUnit = energies.filter(({ unit }) => unit === energy.unit);
        readings.push({
          macros: { ...macros, fiber: fiber.block === undefined ? undefined : fiber.value },
          energy,
          grams,
          isPerServing,
          place: { table, column, block: blocks[0] ?? 0 },
          rank: {
            fromModel,
            notPer100g: grams === 100 && !isPerServing ? 0 : 1,
            offUnitColumn: sameUnit.indexOf(energy) === column ? 0 : 1,
            mixedBlocks: new Set(blocks).size > 1 ? 1 : 0,
            column,
            layout,
            gap,
          },
        });
      }
    }
  };

  for (let column = 0; column < Math.max(1, ...macroWidths(table)); column++) {
    for (const fat of withModel(valuesOf(table, 'fat', column), model?.fat)) {
      for (const carbs of withModel(valuesOf(table, 'carbohydrate', column), model?.carbs)) {
        for (const protein of withModel(valuesOf(table, 'protein', column), model?.protein)) {
          for (const fiber of [{ value: 0 }, ...valuesOf(table, 'fiber', column)]) {
            check(column, { fat, carbs, protein, fiber });
          }
        }
      }
    }
  }

  return readings;
}

const byRank = (a: Reading, b: Reading) =>
  RANK_ORDER.reduce((difference, key) => difference || a.rank[key] - b.rank[key], 0);

function readParts(
  { table, column, block }: Place,
  { fat, carbs, fiber = 0 }: Reading['macros'],
  grams: number
): PrintedLabel {
  const width = Math.min(...macroWidths(table));
  const only = (row: LabelRow, most = grams) => {
    const options = valuesOf(table, row, column, width).filter(({ value }) => value <= most);

    return new Set(options.map(({ value }) => value)).size === 1
      ? options[0].value
      : options.find((option) => option.block === block)?.value;
  };

  const salt = only('salt');
  const sodium = only('sodium') ?? (salt === undefined ? undefined : salt / SALT_G_PER_SODIUM_G);

  return {
    saturatedFat: only('saturatedFat', fat),
    sugar: only('sugar', carbs + fiber),
    sodiumMg: sodium === undefined ? undefined : sodium * MILLIGRAMS_PER_GRAM,
  };
}

function placeReadByModel(tables: LabelTable[], model: Macros): Place | undefined {
  const values = { fat: model.fat, carbohydrate: model.carbs, protein: model.protein };

  return tables
    .flatMap((table) =>
      Array.from({ length: Math.max(0, ...macroWidths(table)) }, (_, column) => ({
        table,
        column,
        block: 0,
      }))
    )
    .find(({ table, column }) =>
      MACRO_ROWS.every((row) =>
        valuesOf(table, row, column).some(({ value }) => value === values[row])
      )
    );
}

const definedOnly = (label: PrintedLabel): PrintedLabel =>
  Object.fromEntries(Object.entries(label).filter(([, value]) => value !== undefined));

function unsummedFiber(
  printed: number | undefined,
  text: string,
  macros: Omit<Macros, 'fiber'>,
  grams: number
): number | undefined {
  if (printed === undefined) {
    return namesRow(text, 'fiber') ? undefined : 0;
  }

  return fitsWeight({ ...macros, fiber: printed }, grams) ? printed : undefined;
}

export function readPrintedLabel(
  { text, rows }: LabelText,
  energyUnit: LabelEnergyUnitChoice,
  model?: ModelReading
): PrintedLabel {
  if (!text.trim()) {
    return {};
  }

  const layouts = rows ? [rows, text] : [text];
  const printed = printedEnergies(layouts[0]);
  const nonZero = printed.filter(({ kcal }) => kcal > 0);
  const energies = nonZero.length > 0 ? nonZero : printed;
  const weightOf = columnWeights(text, energies);
  const tables = layouts.map(readTable);
  const [reading] = tables
    .flatMap((table, layout) => readingsIn(table, layout, model, energies, weightOf))
    .sort(byRank);
  if (!reading) {
    if (!model) {
      return {};
    }

    const place = placeReadByModel(tables, model);
    const grams =
      energies.length === 0 && printsWeight(text, model.grams)
        ? model.grams
        : weightOf(model.kcal, place?.column ?? 0).grams;

    return definedOnly({ ...(place && readParts(place, model, grams)), grams });
  }

  const { macros, energy, grams, isPerServing, place } = reading;
  const unit = energyUnit || 'kcal';
  const inUnit = energies.find(
    (other) => other.unit === unit && isSamePrintedEnergy(other, energy)
  );
  const printedFiber = valuesOf(place.table, 'fiber', place.column)[0]?.value;
  const fiber = macros.fiber ?? unsummedFiber(printedFiber, text, macros, grams);

  return definedOnly({
    ...macros,
    fiber,
    kcal: (inUnit ?? energy).kcal,
    grams,
    isPerServing: isPerServing || undefined,
    ...readParts(place, macros, grams),
  });
}
