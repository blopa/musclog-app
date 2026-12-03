import type { Units } from '@/constants/settings';
import type { EquipmentType } from '@/database/models/Exercise';
import { trainingRules } from '@/utils/rules/training';

import { defaultWeightIncrementKg, type GymSnapshot, isBarLoadedEquipment } from './gym';
import { roundToLoadable } from './plateCalculator';
import { kgToDisplay } from './unitConversion';

const LEGACY_INPUT_STEP = trainingRules.load.legacyInputStep;

export function incrementFor(
  equipmentType: EquipmentType | string | undefined,
  gym: GymSnapshot | null | undefined,
  units: Units
): number {
  if (!gym) {
    return defaultWeightIncrementKg(units);
  }

  if (isBarLoadedEquipment(equipmentType)) {
    const pairable = gym.plates.filter(({ count }) => count >= 2);
    if (pairable.length > 0) {
      return 2 * Math.min(...pairable.map(({ weightKg }) => weightKg));
    }
  }

  return gym.weightIncrementKg;
}

export function weightInputStep(
  equipmentType: EquipmentType | string | undefined,
  gym: GymSnapshot | null | undefined,
  units: Units
): number {
  if (!gym) {
    return LEGACY_INPUT_STEP;
  }

  return Math.round(kgToDisplay(incrementFor(equipmentType, gym, units), units) * 100) / 100;
}

export interface LoadStep {
  incrementKg: number;
  roundLoad: (kg: number) => number;
}

export function loadStepFor(
  equipmentType: EquipmentType | string | undefined,
  gym: GymSnapshot | null | undefined,
  units: Units
): LoadStep {
  return {
    incrementKg: incrementFor(equipmentType, gym, units),
    roundLoad: (kg) => roundToLoadable(kg, equipmentType, gym, units),
  };
}
