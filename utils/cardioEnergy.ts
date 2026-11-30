export type CardioActivity = 'walk' | 'run';

const ML_O2_PER_KG_MIN_REST = 3.5;
const KCAL_PER_LITRE_O2 = 5;
const WALK_COEFFICIENT = 0.1;
const RUN_COEFFICIENT = 0.2;

export interface CardioEnergyInput {
  activity: CardioActivity;
  distanceM: number;
  durationS: number;
  bodyMassKg: number;
  caloriesOverride?: number;
}

export function isCardioActivity(value: unknown): value is CardioActivity {
  return value === 'walk' || value === 'run';
}

export function averageSpeedMetersPerMinute(distanceM: number, durationS: number): number {
  if (!(distanceM > 0) || !(durationS > 0)) {
    return 0;
  }

  return distanceM / (durationS / 60);
}

export function estimateCardioKcal({
  activity,
  distanceM,
  durationS,
  bodyMassKg,
  caloriesOverride,
}: CardioEnergyInput): number {
  if (caloriesOverride !== undefined && Number.isFinite(caloriesOverride) && caloriesOverride > 0) {
    return Math.round(caloriesOverride);
  }

  if (!(bodyMassKg > 0) || !(durationS > 0)) {
    return 0;
  }

  const speed = averageSpeedMetersPerMinute(distanceM, durationS);
  const coefficient = activity === 'run' ? RUN_COEFFICIENT : WALK_COEFFICIENT;
  const vo2 = coefficient * speed + ML_O2_PER_KG_MIN_REST;
  const minutes = durationS / 60;
  const kcal = ((vo2 * bodyMassKg * minutes) / 1000) * KCAL_PER_LITRE_O2;
  return Math.round(kcal);
}
