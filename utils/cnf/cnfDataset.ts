import manifest from '@/data/cnfDataset.json';

import { cnfFieldForCode } from './cnfNutrients';
import { buildCnfSearchRows } from './cnfSearch';
import type { CnfCatalogue, CnfFood, CnfMeasure } from './cnfTypes';

export const CNF_DATASET_FORMAT = 1;

export const CNF_DATASET = manifest;

export class CnfDatasetError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'CnfDatasetError';
  }
}

const FOOD_ROW_LENGTH = 10;

function fail(reason: string): never {
  throw new CnfDatasetError(`The Canadian Nutrient File data is not valid: ${reason}`);
}

function isString(value: unknown): value is string {
  return typeof value === 'string';
}

function isNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function parseMeasure(value: unknown): CnfMeasure {
  if (
    !Array.isArray(value) ||
    value.length !== 3 ||
    !isString(value[0]) ||
    !isString(value[1]) ||
    !isNumber(value[2]) ||
    value[2] <= 0
  ) {
    return fail('a serving size is malformed');
  }

  return [value[0], value[1], value[2]];
}

function parseFood(row: unknown, columnCount: number): CnfFood {
  if (!Array.isArray(row) || row.length !== FOOD_ROW_LENGTH) {
    return fail('a food row has the wrong shape');
  }

  const [code, nameEn, nameFr, altEn, altFr, group, commentEn, commentFr, values, measures] = row;
  if (
    !Number.isInteger(code) ||
    !isString(nameEn) ||
    !isString(nameFr) ||
    !isString(altEn) ||
    !isString(altFr) ||
    !isNumber(group) ||
    !isString(commentEn) ||
    !isString(commentFr) ||
    !Array.isArray(values) ||
    values.length !== columnCount ||
    !values.every((value) => value === null || isNumber(value)) ||
    !Array.isArray(measures)
  ) {
    return fail(`food ${String(code)} is malformed`);
  }

  return {
    code,
    nameEn,
    nameFr,
    altEn,
    altFr,
    group,
    commentEn,
    commentFr,
    values,
    measures: measures.map(parseMeasure),
  };
}

export function parseCnfDataset(text: string): CnfCatalogue {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return fail('it is not JSON');
  }

  if (typeof raw !== 'object' || raw === null) {
    return fail('it is not an object');
  }

  const data = raw as Record<string, unknown>;
  if (data.format !== CNF_DATASET_FORMAT) {
    return fail(`format ${String(data.format)} is not supported`);
  }

  if (
    !isString(data.edition) ||
    !isString(data.source) ||
    !Array.isArray(data.nutrients) ||
    !data.nutrients.every(isNumber) ||
    !Array.isArray(data.groups) ||
    !Array.isArray(data.foods) ||
    data.foods.length === 0
  ) {
    return fail('the header is incomplete');
  }

  const nutrients = data.nutrients as number[];
  const foods = data.foods.map((row) => parseFood(row, nutrients.length));
  const groups = new Map<number, { en: string; fr: string }>();
  for (const group of data.groups) {
    if (
      !Array.isArray(group) ||
      !isNumber(group[0]) ||
      !isString(group[1]) ||
      !isString(group[2])
    ) {
      return fail('a food group is malformed');
    }

    groups.set(group[0], { en: group[1], fr: group[2] });
  }

  return {
    edition: data.edition,
    source: data.source,
    fields: nutrients.map(cnfFieldForCode),
    groups,
    foods,
    search: buildCnfSearchRows(foods),
    byCode: new Map(foods.map((food) => [food.code, food])),
  };
}
