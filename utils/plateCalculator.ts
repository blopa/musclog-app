import type { Units } from '@/constants/settings';
import type { EquipmentType } from '@/database/models/Exercise';
import { trainingRules } from '@/utils/rules/training';

import { type GymPlate, type GymSnapshot, isBarLoadedEquipment } from './gym';
import { displayToKg, kgToDisplay } from './unitConversion';

const UNITS_PER_KG = 100;
const MAX_PAIRS_PER_PLATE = 12;
const NOT_REACHABLE = 0xffff;
const BAR_TOLERANCE_KG = 0.005;

type LoadingGym = Pick<GymSnapshot, 'barWeightKg' | 'plates'>;

export interface PlateLoad {
  platesPerSide: GymPlate[];
  loadedKg: number;
  remainderKg: number;
  belowBar: boolean;
}

interface Denomination {
  weightKg: number;
  units: number;
  pairs: number;
}

interface ReachableTable {
  denominations: Denomination[];
  fewestPlates: Uint16Array;
  choices: Uint8Array[];
}

const roundKg = (kg: number) => Math.round(kg * 10_000) / 10_000;

function denominationsOf(plates: readonly GymPlate[]): Denomination[] {
  return plates
    .map(({ weightKg, count }) => ({
      weightKg,
      units: Math.round(weightKg * UNITS_PER_KG),
      pairs: Math.min(MAX_PAIRS_PER_PLATE, Math.floor(count / 2)),
    }))
    .filter(({ units, pairs }) => units > 0 && pairs > 0)
    .sort((a, b) => b.units - a.units);
}

function reachableWithin(denominations: Denomination[], capUnits: number): ReachableTable {
  let previous = new Uint16Array(capUnits + 1).fill(NOT_REACHABLE);
  previous[0] = 0;
  const choices: Uint8Array[] = [];

  for (const { units, pairs } of denominations) {
    const next = new Uint16Array(capUnits + 1).fill(NOT_REACHABLE);
    const choice = new Uint8Array(capUnits + 1);

    for (let u = 0; u <= capUnits; u++) {
      for (let k = 0; k <= pairs && k * units <= u; k++) {
        const before = previous[u - k * units];
        if (before === NOT_REACHABLE) {
          continue;
        }

        if (before + k < next[u]) {
          next[u] = before + k;
          choice[u] = k;
        }
      }
    }

    choices.push(choice);
    previous = next;
  }

  return { denominations, fewestPlates: previous, choices };
}

function platesFor(table: ReachableTable, units: number): GymPlate[] {
  const result: GymPlate[] = [];
  let remaining = units;
  for (let d = table.denominations.length - 1; d >= 0; d--) {
    const count = table.choices[d][remaining];
    if (count > 0) {
      result.push({ weightKg: table.denominations[d].weightKg, count });
      remaining -= count * table.denominations[d].units;
    }
  }

  return result.sort((a, b) => b.weightKg - a.weightKg);
}

function loadFromUnits(table: ReachableTable, units: number, gym: LoadingGym, targetKg: number) {
  const loadedKg = roundKg(gym.barWeightKg + (2 * units) / UNITS_PER_KG);
  return {
    platesPerSide: platesFor(table, units),
    loadedKg,
    remainderKg: roundKg(targetKg - loadedKg),
    belowBar: false,
  } satisfies PlateLoad;
}

export function platesPerSide(targetKg: number, gym: LoadingGym): PlateLoad {
  const { barWeightKg } = gym;
  if (!Number.isFinite(targetKg) || targetKg < barWeightKg - BAR_TOLERANCE_KG) {
    return {
      platesPerSide: [],
      loadedKg: roundKg(barWeightKg),
      remainderKg: roundKg((Number.isFinite(targetKg) ? targetKg : 0) - barWeightKg),
      belowBar: true,
    };
  }

  const perSideUnits = Math.max(
    0,
    Math.floor(((targetKg - barWeightKg) / 2) * UNITS_PER_KG + 0.5 + 1e-6)
  );
  const table = reachableWithin(denominationsOf(gym.plates), perSideUnits);

  for (let u = perSideUnits; u >= 0; u--) {
    if (table.fewestPlates[u] !== NOT_REACHABLE) {
      return loadFromUnits(table, u, gym, targetKg);
    }
  }

  return loadFromUnits(table, 0, gym, targetKg);
}

export function nearestLoadableKg(targetKg: number, gym: LoadingGym): number {
  const denominations = denominationsOf(gym.plates);
  if (denominations.length === 0 || !Number.isFinite(targetKg)) {
    return roundKg(Math.max(gym.barWeightKg, 0));
  }

  const heaviestPlateUnits = denominations[0].units;
  const targetUnits = Math.max(0, Math.round(((targetKg - gym.barWeightKg) / 2) * UNITS_PER_KG));
  const totalUnits = denominations.reduce((sum, { units, pairs }) => sum + units * pairs, 0);
  const cap = Math.min(totalUnits, targetUnits + heaviestPlateUnits * 2);
  const table = reachableWithin(denominations, cap);

  let best = 0;
  let bestDistance = Infinity;
  for (let u = 0; u <= cap; u++) {
    if (table.fewestPlates[u] === NOT_REACHABLE) {
      continue;
    }

    const distance = Math.abs(u - targetUnits);
    if (distance < bestDistance) {
      best = u;
      bestDistance = distance;
    }
  }

  return roundKg(gym.barWeightKg + (2 * best) / UNITS_PER_KG);
}

const NO_GYM_BAR_STEP: Record<Units, number> = trainingRules.load.noGymBarStep;
const NO_GYM_FINE_STEP: Record<Units, number> = trainingRules.load.noGymFineStep;

export function roundToLoadable(
  kg: number,
  equipmentType: EquipmentType | string | undefined,
  gym: GymSnapshot | null | undefined,
  units: Units
): number {
  if (!Number.isFinite(kg) || kg <= 0) {
    return 0;
  }

  if (!gym) {
    const step = isBarLoadedEquipment(equipmentType)
      ? NO_GYM_BAR_STEP[units]
      : NO_GYM_FINE_STEP[units];
    return displayToKg(Math.round(kgToDisplay(kg, units) / step) * step, units);
  }

  if (isBarLoadedEquipment(equipmentType) && gym.plates.length > 0) {
    return nearestLoadableKg(kg, gym);
  }

  return roundKg(Math.max(0, Math.round(kg / gym.weightIncrementKg) * gym.weightIncrementKg));
}

const EXACT_LOAD_TOLERANCE_KG = 0.05;

export function isExactLoad(load: PlateLoad): boolean {
  return !load.belowBar && Math.abs(load.remainderKg) < EXACT_LOAD_TOLERANCE_KG;
}

export function displayedLoadKg(load: PlateLoad, targetKg: number): number {
  return isExactLoad(load) ? targetKg : load.loadedKg;
}
