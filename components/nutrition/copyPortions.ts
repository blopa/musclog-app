import { roundToDecimalPlaces } from 'platework/src/utils/roundDecimal';

import type { FoodAmountValue, NutritionBasis } from '@/utils/foodAmountEntry';
import { isMealPrepGroupId } from '@/utils/mealPrepGroupId';
import {
  type LoggedPortionFields,
  type PortionIncreaseColumns,
  portionIncreaseSubject,
} from '@/utils/portionIncrease';

import type { ResolvedLogEntry } from './foodTypes';

export type CopyPortionRow = {
  key: string;
  name: string;
  kind: 'food' | 'savedMeal' | 'batch';
  entries: ResolvedLogEntry[];
  basis: NutritionBasis;
  base: FoodAmountValue | null;
};

export type CopiedAmounts = ReadonlyMap<string, PortionIncreaseColumns>;

const AMOUNT_DECIMALS = 6;

function foodRow(entry: ResolvedLogEntry): CopyPortionRow {
  const subject = portionIncreaseSubject(entry.log, entry.gramWeight);
  const row = {
    key: entry.log.id,
    name: entry.displayName,
    kind: 'food' as const,
    entries: [entry],
    basis: 'per_100g' as const,
  };

  switch (subject?.kind) {
    case undefined:
      return { ...row, base: null };
    case 'servings':
      return { ...row, basis: 'per_serving', base: { amount: subject.servings } };
    case 'volume':
      return {
        ...row,
        base: { amount: subject.grams, enteredUnit: subject.unit, enteredAmount: subject.volume },
      };
    case 'mass':
      return { ...row, base: { amount: subject.grams } };
  }
}

/** A saved meal or a prepared batch is one unit; every other logged food is its own row. */
export function copyPortionRows(
  entries: readonly ResolvedLogEntry[],
  savedMealIds: ReadonlySet<string>
): CopyPortionRow[] {
  const rows: CopyPortionRow[] = [];
  const units = new Map<string, CopyPortionRow>();

  for (const entry of entries) {
    const { groupId, loggedMealName, type } = entry.log;
    const isBatch = isMealPrepGroupId(groupId);
    if (!groupId || (!isBatch && !savedMealIds.has(groupId))) {
      rows.push(foodRow(entry));
      continue;
    }

    const key = `${type}:${groupId}`;
    const unit = units.get(key);
    if (unit) {
      unit.entries.push(entry);
      unit.base = { amount: (unit.base?.amount ?? 0) + entry.gramWeight };
      continue;
    }

    const created: CopyPortionRow = {
      key,
      name: loggedMealName || entry.displayName,
      kind: isBatch ? 'batch' : 'savedMeal',
      entries: [entry],
      basis: 'per_100g',
      base: { amount: entry.gramWeight },
    };
    units.set(key, created);
    rows.push(created);
  }

  return rows.map((row) => (row.base && row.base.amount > 0 ? row : { ...row, base: null }));
}

export function isSameAmount(first: FoodAmountValue, second: FoodAmountValue): boolean {
  return (
    first.amount === second.amount &&
    first.enteredUnit === second.enteredUnit &&
    first.enteredAmount === second.enteredAmount
  );
}

export function copyRatio(row: CopyPortionRow, value: FoodAmountValue | undefined): number {
  return row.base && value ? value.amount / row.base.amount : 1;
}

function enteredColumns(
  log: LoggedPortionFields,
  row: CopyPortionRow,
  value: FoodAmountValue,
  ratio: number
): Pick<PortionIncreaseColumns, 'enteredUnit' | 'enteredAmount'> {
  if (row.base?.enteredUnit || value.enteredUnit) {
    return { enteredUnit: value.enteredUnit, enteredAmount: value.enteredAmount };
  }

  return log.enteredUnit && log.enteredAmount && log.enteredAmount > 0
    ? {
        enteredUnit: log.enteredUnit,
        enteredAmount: roundToDecimalPlaces(log.enteredAmount * ratio, AMOUNT_DECIMALS),
      }
    : { enteredUnit: undefined, enteredAmount: undefined };
}

/** The amount columns of every copy whose portion was changed, keyed by the source log. */
export function copiedAmounts(
  rows: readonly CopyPortionRow[],
  edits: ReadonlyMap<string, FoodAmountValue>
): CopiedAmounts {
  const amounts = new Map<string, PortionIncreaseColumns>();

  for (const row of rows) {
    const value = edits.get(row.key);
    if (!row.base || !value || isSameAmount(row.base, value)) {
      continue;
    }

    const ratio = copyRatio(row, value);
    for (const { log } of row.entries) {
      amounts.set(log.id, {
        amount: roundToDecimalPlaces(log.amount * ratio, AMOUNT_DECIMALS),
        portionId: log.portionId,
        ...enteredColumns(log, row, value, ratio),
      });
    }
  }

  return amounts;
}
