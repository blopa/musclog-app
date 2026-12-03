import type { Units } from '@/constants/settings';
import type { EquipmentType } from '@/database/models/Exercise';
import { trainingRules } from '@/utils/rules/training';

import { displayToKg } from './unitConversion';

export interface GymPlate {
  weightKg: number;
  count: number;
}

export interface GymSnapshot {
  id: string;
  name: string;
  barWeightKg: number;
  plates: GymPlate[];
  weightIncrementKg: number;
  equipment: EquipmentType[];
  weightUnit?: 'kg' | 'lbs';
}

export interface GymRowLike {
  id: string;
  name: string;
  barWeightKg: number;
  platesJson: string;
  weightIncrementKg: number;
  equipmentJson: string;
  weightUnit?: string | null;
}

export const EQUIPMENT_TYPES: readonly EquipmentType[] = [
  'barbell',
  'dumbbell',
  'cable',
  'plate_machine',
  'smith_machine',
  'kettlebell',
  'resistance_band',
  'medicine_ball',
  'pneumatic_machine',
  'cardio',
  'bodyweight',
  'other',
];

export const ALWAYS_AVAILABLE_EQUIPMENT: readonly EquipmentType[] = ['bodyweight', 'other'];

export const BAR_LOADED_EQUIPMENT: readonly EquipmentType[] = ['barbell', 'smith_machine'];

export const isBarLoadedEquipment = (equipmentType: EquipmentType | string | null | undefined) =>
  !!equipmentType && (BAR_LOADED_EQUIPMENT as readonly string[]).includes(equipmentType);

export const DEFAULT_BAR_WEIGHT_KG = trainingRules.load.barWeight.metric;
export const DEFAULT_WEIGHT_INCREMENT_KG = trainingRules.load.weightIncrement.metric;

const COMMERCIAL_PLATE_COUNT = trainingRules.load.commercialPlateCount;

const METRIC_PLATES_KG = trainingRules.load.plates.metric;
const IMPERIAL_PLATES_LB = trainingRules.load.plates.imperial;

export const GYM_WEIGHT_STORAGE_DECIMALS = 7;
export const toStoredGymWeightKg = (value: number): number => {
  const factor = 10 ** GYM_WEIGHT_STORAGE_DECIMALS;
  return Math.round(value * factor) / factor;
};

export function defaultPlates(units: Units): GymPlate[] {
  return units === 'imperial'
    ? IMPERIAL_PLATES_LB.map((lb) => ({
        weightKg: toStoredGymWeightKg(displayToKg(lb, 'imperial')),
        count: COMMERCIAL_PLATE_COUNT,
      }))
    : METRIC_PLATES_KG.map((kg) => ({ weightKg: kg, count: COMMERCIAL_PLATE_COUNT }));
}

export function defaultBarWeightKg(units: Units): number {
  return units === 'imperial'
    ? toStoredGymWeightKg(displayToKg(trainingRules.load.barWeight.imperial, 'imperial'))
    : DEFAULT_BAR_WEIGHT_KG;
}

export function defaultWeightIncrementKg(units: Units): number {
  return units === 'imperial'
    ? toStoredGymWeightKg(displayToKg(trainingRules.load.weightIncrement.imperial, 'imperial'))
    : DEFAULT_WEIGHT_INCREMENT_KG;
}

export function defaultGymSnapshot(units: Units): GymSnapshot {
  return {
    id: 'default',
    name: 'default',
    barWeightKg: defaultBarWeightKg(units),
    plates: defaultPlates(units),
    weightIncrementKg: defaultWeightIncrementKg(units),
    equipment: [],
  };
}

const isEquipmentType = (value: unknown): value is EquipmentType =>
  typeof value === 'string' && (EQUIPMENT_TYPES as readonly string[]).includes(value);

function safeParse(raw: string | null | undefined): unknown {
  if (!raw) {
    return null;
  }

  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function parsePlates(raw: string | null | undefined): GymPlate[] {
  const parsed = safeParse(raw);
  if (!Array.isArray(parsed)) {
    return [];
  }

  const byWeight = new Map<number, number>();
  for (const entry of parsed) {
    const weightKg = Number(entry?.weightKg);
    const count = Math.floor(Number(entry?.count));
    if (!Number.isFinite(weightKg) || weightKg <= 0 || !Number.isFinite(count) || count <= 0) {
      continue;
    }

    const key = toStoredGymWeightKg(weightKg);
    byWeight.set(key, (byWeight.get(key) ?? 0) + count);
  }

  return [...byWeight]
    .map(([weightKg, count]) => ({ weightKg, count }))
    .sort((a, b) => b.weightKg - a.weightKg);
}

export function parseEquipment(raw: string | null | undefined): EquipmentType[] {
  const parsed = safeParse(raw);
  if (!Array.isArray(parsed)) {
    return [];
  }

  return [...new Set(parsed.filter(isEquipmentType))];
}

export const serializePlates = (plates: readonly GymPlate[]): string =>
  JSON.stringify(
    plates.map(({ weightKg, count }) => ({
      weightKg: toStoredGymWeightKg(weightKg),
      count,
    }))
  );

export const serializeEquipment = (equipment: readonly EquipmentType[]): string =>
  JSON.stringify([...new Set(equipment)]);

export function snapshotFromGymRow(row: GymRowLike): GymSnapshot {
  const barWeightKg = Number(row.barWeightKg);
  const weightIncrementKg = Number(row.weightIncrementKg);

  return {
    id: row.id,
    name: row.name,
    barWeightKg:
      Number.isFinite(barWeightKg) && barWeightKg >= 0 ? barWeightKg : DEFAULT_BAR_WEIGHT_KG,
    plates: parsePlates(row.platesJson),
    weightIncrementKg:
      Number.isFinite(weightIncrementKg) && weightIncrementKg > 0
        ? weightIncrementKg
        : DEFAULT_WEIGHT_INCREMENT_KG,
    equipment: parseEquipment(row.equipmentJson),
    weightUnit: row.weightUnit === 'kg' || row.weightUnit === 'lbs' ? row.weightUnit : undefined,
  };
}

export function isEquipmentAvailable(
  equipmentType: EquipmentType | string | undefined,
  gym: Pick<GymSnapshot, 'equipment'> | null | undefined
): boolean {
  if (!gym || !equipmentType) {
    return true;
  }

  if ((ALWAYS_AVAILABLE_EQUIPMENT as readonly string[]).includes(equipmentType)) {
    return true;
  }

  return (gym.equipment as readonly string[]).includes(equipmentType);
}
