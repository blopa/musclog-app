import type { FoodNutritionBasis } from '@/database/models/Food';
import { isVolumeUnit, type VolumeUnit } from '@/utils/foodVolume';

export type LoggedPortionFields = {
  amount: number;
  portionId?: string;
  enteredUnit?: string;
  enteredAmount?: number;
  snapshotBasis?: FoodNutritionBasis;
};

export type PortionIncreaseSubject =
  | { kind: 'mass'; grams: number }
  | { kind: 'volume'; unit: VolumeUnit; volume: number; grams: number }
  | { kind: 'servings'; servings: number };

export type PortionIncreaseColumns = {
  amount: number;
  portionId: string | undefined;
  enteredUnit: string | undefined;
  enteredAmount: number | undefined;
};

export type QuickAdditionId = 'half' | 'same';

export type QuickAddition = { id: QuickAdditionId; amount: number };

const QUICK_ADDITION_SHARES = [
  { id: 'half', share: 0.5 },
  { id: 'same', share: 1 },
] as const satisfies readonly { id: QuickAdditionId; share: number }[];

export const VOLUME_ADD_STEP = {
  ml: 10,
  l: 0.1,
  tsp: 0.5,
  tbsp: 0.5,
  cup: 0.25,
  fl_oz: 1,
} as const satisfies Record<VolumeUnit, number>;

function isPositive(value: number | undefined): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0;
}

export function portionIncreaseSubject(
  fields: LoggedPortionFields,
  gramWeight: number
): PortionIncreaseSubject | null {
  if (fields.snapshotBasis === 'per_serving') {
    return isPositive(fields.amount) ? { kind: 'servings', servings: fields.amount } : null;
  }

  if (!isPositive(gramWeight)) {
    return null;
  }

  if (!fields.portionId && isVolumeUnit(fields.enteredUnit) && isPositive(fields.enteredAmount)) {
    return {
      kind: 'volume',
      unit: fields.enteredUnit,
      volume: fields.enteredAmount,
      grams: gramWeight,
    };
  }

  return { kind: 'mass', grams: gramWeight };
}

export function portionQuantity(subject: PortionIncreaseSubject): number {
  switch (subject.kind) {
    case 'mass':
      return subject.grams;
    case 'volume':
      return subject.volume;
    case 'servings':
      return subject.servings;
  }
}

export function isValidAddition(added: number): boolean {
  return isPositive(added);
}

export function portionIncreaseRatio(subject: PortionIncreaseSubject, added: number): number {
  const current = portionQuantity(subject);
  return isValidAddition(added) ? (current + added) / current : 1;
}

export function scaleTotals<T extends Record<string, number>>(totals: T, ratio: number): T {
  const scaled = { ...totals };
  for (const key of Object.keys(scaled) as (keyof T)[]) {
    scaled[key] = (totals[key] * ratio) as T[keyof T];
  }

  return scaled;
}

export function planPortionIncrease(
  fields: LoggedPortionFields,
  gramWeight: number,
  added: number
): PortionIncreaseColumns {
  if (!isValidAddition(added)) {
    throw new RangeError(`Cannot increase a portion by ${added}`);
  }

  const subject = portionIncreaseSubject(fields, gramWeight);
  if (!subject) {
    throw new Error('Cannot increase the portion of this nutrition log');
  }

  switch (subject.kind) {
    case 'mass':
      return {
        amount: subject.grams + added,
        portionId: undefined,
        enteredUnit: undefined,
        enteredAmount: undefined,
      };
    case 'volume':
      return {
        amount: subject.grams * portionIncreaseRatio(subject, added),
        portionId: undefined,
        enteredUnit: subject.unit,
        enteredAmount: subject.volume + added,
      };
    case 'servings':
      return {
        amount: subject.servings + added,
        portionId: fields.portionId,
        enteredUnit: fields.enteredUnit,
        enteredAmount: fields.enteredAmount,
      };
  }
}

export function quickAdditions(subject: PortionIncreaseSubject): QuickAddition[] {
  const current = portionQuantity(subject);
  return QUICK_ADDITION_SHARES.map(({ id, share }) => ({ id, amount: current * share }));
}
