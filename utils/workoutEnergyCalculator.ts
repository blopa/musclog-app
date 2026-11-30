/**
 * Metabolic Work-Energy Model (MWEM)
 *
 * Calculates calorie expenditure for resistance training based on mechanical
 * work (Force × Distance), metabolic efficiency, and anaerobic multipliers.
 *
 * Based on: Reis et al. (2017), Scott (2011), Robergs (2007)
 */

import convert from 'convert';

import type { EquipmentType, Gender, MechanicType, MuscleGroup } from '@/database/models';
// From the pure family module, not the model file: this is a value import, and pulling in
// `Exercise.ts` would drag the WatermelonDB model class into a module that must stay pure.
import { muscleGroupFamily } from '@/database/models/muscleGroupFamily';

const G = 9.80665;
const J_TO_KCAL = 4184;
const EFFICIENCY = 0.22;

export interface MWEMExerciseInput {
  mechanicType: MechanicType;
  muscleGroup: MuscleGroup;
  equipmentType: EquipmentType;
  loadMultiplier: number;
}

export interface MWEMSetInput {
  weight: number;
  reps: number;
}

export interface MWEMInput {
  user: {
    weightKg: number;
    heightCm: number;
    gender: Gender;
  };
  exercise: MWEMExerciseInput;
  sets: MWEMSetInput[];
}

function resolveDisplacementFactor(muscleGroup: MuscleGroup, mechanicType: MechanicType): number {
  if (muscleGroupFamily(muscleGroup) === 'legs') {
    return 0.45;
  }

  if (mechanicType === 'isolation' && muscleGroupFamily(muscleGroup) === 'arms') {
    return 0.25;
  }

  return 0.35;
}

function resolveBodyweightContribution(
  equipmentType: EquipmentType,
  mechanicType: MechanicType,
  muscleGroup: MuscleGroup,
  weightKg: number
): number {
  if (equipmentType === 'bodyweight') {
    return weightKg;
  }

  if (mechanicType === 'compound' && muscleGroupFamily(muscleGroup) === 'legs') {
    return 0.88 * weightKg;
  }

  if (mechanicType === 'compound') {
    return 0.1 * weightKg;
  }

  return 0.05 * weightKg;
}

function resolveAnaerobicMultiplier(
  mechanicType: MechanicType,
  equipmentType: EquipmentType
): number {
  return equipmentType === 'bodyweight' || mechanicType === 'compound' ? 1.5 : 1.1;
}

export function calculateExerciseKcal(input: MWEMInput): number {
  const { user, exercise, sets } = input;
  const { weightKg, heightCm, gender } = user;
  const { mechanicType, muscleGroup, equipmentType, loadMultiplier } = exercise;

  const dFactor = resolveDisplacementFactor(muscleGroup, mechanicType);
  const distance = (convert(heightCm, 'cm').to('m') as number) * dFactor;
  const bodyMass = resolveBodyweightContribution(
    equipmentType,
    mechanicType,
    muscleGroup,
    weightKg
  );
  const anaerobicFactor = resolveAnaerobicMultiplier(mechanicType, equipmentType);
  const genderFactor = gender === 'female' ? 0.9 : 1.0;

  let totalKcal = 0;

  for (const set of sets) {
    if (set.weight === 0 && equipmentType !== 'bodyweight') {
      continue;
    }

    if (set.reps <= 0) {
      continue;
    }

    const totalMass = set.weight + bodyMass;
    const workJoules = totalMass * G * distance * set.reps;
    const kcal = workJoules / (J_TO_KCAL * EFFICIENCY);
    totalKcal += kcal * anaerobicFactor * loadMultiplier * genderFactor;
  }

  return totalKcal;
}

export function calculateWorkoutKcal(inputs: MWEMInput[]): number {
  return inputs.reduce((sum, input) => sum + calculateExerciseKcal(input), 0);
}
