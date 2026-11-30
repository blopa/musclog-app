import convert from 'convert';

import { bmiFromWeightAndHeightM } from './nutritionCalculator';

export interface BMIStatus {
  bmi: number;
  statusKey: string;
}

export function getBMIStatusKey(bmi: number): string {
  if (bmi < 18.5) {
    return 'profile.bmiStatus.underweight';
  } else if (bmi < 25) {
    return 'profile.bmiStatus.normal';
  } else if (bmi < 30) {
    return 'profile.bmiStatus.overweight';
  } else {
    return 'profile.bmiStatus.obese';
  }
}

export function calculateBMIWithStatus(
  weight: number,
  height: number,
  weightUnit: 'kg' | 'lbs',
  heightUnit: 'm' | 'cm' | 'in'
): BMIStatus {
  let weightKg = weight;
  if (weightUnit === 'lbs') {
    weightKg = convert(weight, 'lbs').to('kg');
  }

  let heightM = height;
  if (heightUnit === 'cm') {
    heightM = convert(height, 'cm').to('m');
  } else if (heightUnit === 'in') {
    heightM = convert(height, 'in').to('m');
  }

  const bmi = bmiFromWeightAndHeightM(weightKg, heightM);

  const statusKey = getBMIStatusKey(bmi);

  return {
    bmi,
    statusKey,
  };
}
