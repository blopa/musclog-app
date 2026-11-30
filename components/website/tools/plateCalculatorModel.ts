import type { Units } from '@/constants/settings';
import type { GymSnapshot } from '@/utils/gym';
import { nearestLoadableKg, platesPerSide } from '@/utils/plateCalculator';
import { displayToKg, kgToDisplay } from '@/utils/unitConversion';

import { isInRange, parseToolNumber } from './toolNumbers';

export const MAX_PLATE_TARGET: Record<Units, number> = { metric: 1000, imperial: 2200 };

export type PlateProblem = 'target';

export type PlateValidation =
  { ok: true; target: number } | { ok: false; problem: PlateProblem | null };

export function validatePlateTarget(text: string, units: Units): PlateValidation {
  if (text.trim() === '') {
    return { ok: false, problem: null };
  }

  const target = parseToolNumber(text);
  if (!isInRange(target, 0.01, MAX_PLATE_TARGET[units])) {
    return { ok: false, problem: 'target' };
  }

  return { ok: true, target };
}

export interface PlateLine {
  weight: number;
  count: number;
}

export interface PlateSolution {
  perSide: PlateLine[];
  loadedWeight: number;
  remainder: number;
  exact: boolean;
  belowBar: boolean;
  barWeight: number;
  nearestLoadable: number;
}

const round2 = (value: number) => Math.round(value * 100) / 100;
const round1 = (value: number) => Math.round(value * 10) / 10;
const EXACT_TOLERANCE = 0.05;

export function solvePlateLoad(target: number, units: Units, gym: GymSnapshot): PlateSolution {
  const targetKg = displayToKg(target, units);
  const load = platesPerSide(targetKg, gym);
  const loadedWeight = round1(kgToDisplay(load.loadedKg, units));
  const remainder = round2(target - loadedWeight);

  return {
    perSide: load.platesPerSide.map((plate) => ({
      weight: round2(kgToDisplay(plate.weightKg, units)),
      count: plate.count,
    })),
    loadedWeight,
    remainder,
    exact: Math.abs(target - loadedWeight) < EXACT_TOLERANCE,
    belowBar: load.belowBar,
    barWeight: round2(kgToDisplay(gym.barWeightKg, units)),
    nearestLoadable: round2(kgToDisplay(nearestLoadableKg(targetKg, gym), units)),
  };
}
