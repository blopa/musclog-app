import convert from 'convert';
import { formatAppDecimal, formatAppInteger } from 'platework/src/utils/formatAppNumber';
import type { RecordResult } from 'react-native-health-connect';

import type { Units } from '@/constants/settings';
import i18n from '@/lang/lang';
import { getTimezoneAt } from '@/utils/timezone';
import { offsetMinutesToTimezone } from '@/utils/timezoneOffset';
import { cmToDisplay, kgToDisplay } from '@/utils/unitConversion';

import { HealthConnectError, HealthConnectErrorCode } from './healthConnectErrors';

export enum MetricType {
  HEIGHT = 'height',
  WEIGHT = 'weight',
  BODY_FAT = 'body_fat',
  LEAN_BODY_MASS = 'lean_body_mass',
  BMR = 'basal_metabolic_rate',
  TOTAL_CALORIES = 'total_calories_burned',
  NUTRITION = 'nutrition',
  EXERCISE = 'exercise',
  STEPS = 'daily_steps',
}

export enum UnitSystem {
  METRIC = 'metric',
  IMPERIAL = 'imperial',
}

export const HC_TO_APP_METRIC_MAP: Record<string, MetricType> = {
  Height: MetricType.HEIGHT,
  Weight: MetricType.WEIGHT,
  BodyFat: MetricType.BODY_FAT,
  LeanBodyMass: MetricType.LEAN_BODY_MASS,
  BasalMetabolicRate: MetricType.BMR,
  TotalCaloriesBurned: MetricType.TOTAL_CALORIES,
  Nutrition: MetricType.NUTRITION,
  ExerciseSession: MetricType.EXERCISE,
  Steps: MetricType.STEPS,
};

export const METRIC_VALIDATION_RANGES: Record<
  MetricType,
  { min: number; max: number; unit: string }
> = {
  [MetricType.HEIGHT]: { min: 50, max: 300, unit: 'cm' },
  [MetricType.WEIGHT]: { min: 20, max: 500, unit: 'kg' },
  [MetricType.BODY_FAT]: { min: 2, max: 70, unit: '%' },
  [MetricType.LEAN_BODY_MASS]: { min: 10, max: 300, unit: 'kg' },
  [MetricType.BMR]: { min: 500, max: 10000, unit: 'kcal/day' },
  [MetricType.TOTAL_CALORIES]: { min: 0, max: 20000, unit: 'kcal' },
  [MetricType.NUTRITION]: { min: 0, max: 100000, unit: 'kcal' },
  [MetricType.EXERCISE]: { min: 0, max: 86400000, unit: 'ms' },
  [MetricType.STEPS]: { min: 0, max: 200000, unit: 'steps' },
};

const CONVERSION_FACTORS = {
  KJ_TO_KCAL: 0.239006,
  KCAL_TO_KJ: 4.184,
};

export class HealthKitBodyFatConverter {
  // HealthKit's percent unit runs from 0 to 1. Apple Health can also hold whole percentages that
  // this app saved into it, so a quantity above 1 is already a percentage.
  static toPercent(quantity: number): number {
    return quantity > 1 ? quantity : quantity * 100;
  }

  static toQuantity(percent: number): number {
    return percent / 100;
  }
}

export class HeightConverter {
  static metersToCm(meters: number): number {
    return convert(meters, 'm').to('cm') as number;
  }

  static cmToMeters(cm: number): number {
    return convert(cm, 'cm').to('m') as number;
  }

  static cmToInches(cm: number): number {
    return convert(cm, 'cm').to('in') as number;
  }

  static inchesToCm(inches: number): number {
    return convert(inches, 'in').to('cm') as number;
  }

  static formatHeight(cm: number, system: UnitSystem): string {
    const units: Units = system === UnitSystem.IMPERIAL ? 'imperial' : 'metric';
    const displayIn = cmToDisplay(cm, units);
    if (system === UnitSystem.IMPERIAL) {
      const totalInches = displayIn;
      const feet = Math.floor(totalInches / 12);
      const inches = Math.round(totalInches % 12);
      return i18n.t('common.heightFormatImperial', { feet, inches });
    }

    return i18n.t('common.heightFormatMetric', { value: Math.round(displayIn) });
  }
}

export class WeightConverter {
  static kgToLbs(kg: number): number {
    return convert(kg, 'kg').to('lb') as number;
  }

  static lbsToKg(lbs: number): number {
    return convert(lbs, 'lb').to('kg') as number;
  }

  static gToKg(grams: number): number {
    return convert(grams, 'g').to('kg') as number;
  }

  static kgToG(kg: number): number {
    return convert(kg, 'kg').to('g') as number;
  }

  static formatWeight(kg: number, system: UnitSystem, decimals: number = 1): string {
    const units: Units = system === UnitSystem.IMPERIAL ? 'imperial' : 'metric';
    const display = kgToDisplay(kg, units);
    const locale = i18n.resolvedLanguage ?? i18n.language;

    const formatRoundedValue = (value: number, decimalPlaces: number): string => {
      if (decimalPlaces >= 0) {
        return formatAppDecimal(locale, value, decimalPlaces);
      }

      if (value % 1 === 0) {
        return formatAppInteger(locale, value, { useGrouping: false });
      }

      return formatAppDecimal(locale, value, 1);
    };

    const rounded = formatRoundedValue(display, decimals);

    return system === UnitSystem.IMPERIAL
      ? i18n.t('common.weightFormatLbs', { value: rounded })
      : i18n.t('common.weightFormatG', { value: rounded });
  }
}

export class EnergyConverter {
  static kjToKcal(kj: number): number {
    return kj * CONVERSION_FACTORS.KJ_TO_KCAL;
  }

  static kcalToKj(kcal: number): number {
    return kcal * CONVERSION_FACTORS.KCAL_TO_KJ;
  }

  static formatCalories(kcal: number, decimals: number = 0): string {
    const locale = i18n.resolvedLanguage ?? i18n.language;
    const num =
      decimals === 0
        ? formatAppInteger(locale, Math.round(kcal))
        : formatAppDecimal(locale, kcal, decimals);

    return i18n.t('common.amount_kcal', {
      amount: `${num} ${i18n.t('common.energyUnit.kcal')}`,
    });
  }
}

export class TimestampConverter {
  static isoToUnix(isoString: string): number {
    return new Date(isoString).getTime();
  }

  static unixToIso(timestamp: number): string {
    return new Date(timestamp).toISOString();
  }

  static getTimezoneOffset(): number {
    return new Date().getTimezoneOffset();
  }

  static getTimezone(at: number = Date.now(), recordedOffsetSeconds?: number): string {
    if (
      recordedOffsetSeconds !== undefined &&
      Number.isInteger(recordedOffsetSeconds / 60) &&
      Math.abs(recordedOffsetSeconds) <= 14 * 60 * 60
    ) {
      return offsetMinutesToTimezone(recordedOffsetSeconds / 60);
    }

    return getTimezoneAt(at);
  }

  static isValidTimestamp(timestamp: number): boolean {
    const now = Date.now();
    return timestamp <= now + 60000 && timestamp > 0;
  }
}

export class DataValidator {
  static validateMetricValue(metricType: MetricType, value: number): void {
    const range = METRIC_VALIDATION_RANGES[metricType];

    if (value < range.min || value > range.max) {
      throw new HealthConnectError(
        HealthConnectErrorCode.INVALID_VALUE_RANGE,
        `${metricType} value ${value} is outside valid range [${range.min}, ${range.max}] ${range.unit}`,
        {
          retryable: false,
          context: { metricType, value, range },
        }
      );
    }
  }

  static validateTimestamp(timestamp: number): void {
    if (!TimestampConverter.isValidTimestamp(timestamp)) {
      throw new HealthConnectError(
        HealthConnectErrorCode.INVALID_TIMESTAMP,
        `Invalid timestamp: ${timestamp}. Cannot be in the future or negative.`,
        {
          retryable: false,
          context: { timestamp, now: Date.now() },
        }
      );
    }
  }

  static isOutlier(value: number, recentValues: number[]): boolean {
    if (recentValues.length < 3) {
      return false;
    }

    const mean = recentValues.reduce((sum, v) => sum + v, 0) / recentValues.length;
    const variance =
      recentValues.reduce((sum, v) => sum + Math.pow(v - mean, 2), 0) / recentValues.length;
    const stdDev = Math.sqrt(variance);

    const zScore = Math.abs((value - mean) / stdDev);

    return zScore > 3;
  }
}

export class HealthDataTransformer {
  static transformHeight(hcRecord: RecordResult<'Height'>): {
    type: MetricType;
    value: number;
    unit: string;
    date: number;
    timezone: string;
  } {
    // Health Connect returns height in meters
    const heightCm = HeightConverter.metersToCm(hcRecord.height.inMeters);

    DataValidator.validateMetricValue(MetricType.HEIGHT, heightCm);
    const timestamp = TimestampConverter.isoToUnix(hcRecord.time);
    DataValidator.validateTimestamp(timestamp);

    return {
      type: MetricType.HEIGHT,
      value: heightCm,
      unit: 'cm',
      date: timestamp,
      timezone: TimestampConverter.getTimezone(timestamp, hcRecord.zoneOffset?.totalSeconds),
    };
  }

  static transformWeight(hcRecord: RecordResult<'Weight'>): {
    type: MetricType;
    value: number;
    unit: string;
    date: number;
    timezone: string;
  } {
    // Health Connect returns weight in kilograms
    const weightKg = hcRecord.weight.inKilograms;

    DataValidator.validateMetricValue(MetricType.WEIGHT, weightKg);
    const timestamp = TimestampConverter.isoToUnix(hcRecord.time);
    DataValidator.validateTimestamp(timestamp);

    return {
      type: MetricType.WEIGHT,
      value: weightKg,
      unit: 'kg',
      date: timestamp,
      timezone: TimestampConverter.getTimezone(timestamp, hcRecord.zoneOffset?.totalSeconds),
    };
  }

  static transformBodyFat(hcRecord: RecordResult<'BodyFat'>): {
    type: MetricType;
    value: number;
    unit: string;
    date: number;
    timezone: string;
  } {
    // Health Connect returns body fat as percentage
    const bodyFatPercent = hcRecord.percentage;

    DataValidator.validateMetricValue(MetricType.BODY_FAT, bodyFatPercent);
    const timestamp = TimestampConverter.isoToUnix(hcRecord.time);
    DataValidator.validateTimestamp(timestamp);

    return {
      type: MetricType.BODY_FAT,
      value: bodyFatPercent,
      unit: '%',
      date: timestamp,
      timezone: TimestampConverter.getTimezone(timestamp, hcRecord.zoneOffset?.totalSeconds),
    };
  }

  static transformLeanBodyMass(hcRecord: RecordResult<'LeanBodyMass'>): {
    type: MetricType;
    value: number;
    unit: string;
    date: number;
    timezone: string;
  } {
    // Health Connect returns lean body mass in kilograms
    const leanBodyMassKg = hcRecord.mass.inKilograms;

    DataValidator.validateMetricValue(MetricType.LEAN_BODY_MASS, leanBodyMassKg);
    const timestamp = TimestampConverter.isoToUnix(hcRecord.time);
    DataValidator.validateTimestamp(timestamp);

    return {
      type: MetricType.LEAN_BODY_MASS,
      value: leanBodyMassKg,
      unit: 'kg',
      date: timestamp,
      timezone: TimestampConverter.getTimezone(timestamp, hcRecord.zoneOffset?.totalSeconds),
    };
  }

  static transformTotalCalories(hcRecord: RecordResult<'TotalCaloriesBurned'>): {
    type: MetricType;
    value: number;
    unit: string;
    date: number;
    timezone: string;
  } {
    // Health Connect returns energy in kilocalories
    const caloriesKcal = hcRecord.energy.inKilocalories;

    DataValidator.validateMetricValue(MetricType.TOTAL_CALORIES, caloriesKcal);
    const timestamp = TimestampConverter.isoToUnix(hcRecord.startTime);
    DataValidator.validateTimestamp(timestamp);

    return {
      type: MetricType.TOTAL_CALORIES,
      value: caloriesKcal,
      unit: 'kcal',
      date: timestamp,
      timezone: TimestampConverter.getTimezone(timestamp),
    };
  }

  static transformBMR(hcRecord: RecordResult<'BasalMetabolicRate'>): {
    type: MetricType;
    value: number;
    unit: string;
    date: number;
    timezone: string;
  } {
    // Health Connect returns BMR in kilocalories per day
    const bmrKcal = hcRecord.basalMetabolicRate.inKilocaloriesPerDay;

    DataValidator.validateMetricValue(MetricType.BMR, bmrKcal);
    const timestamp = TimestampConverter.isoToUnix(hcRecord.time);
    DataValidator.validateTimestamp(timestamp);

    return {
      type: MetricType.BMR,
      value: bmrKcal,
      unit: 'kcal/day',
      date: timestamp,
      timezone: TimestampConverter.getTimezone(timestamp, hcRecord.zoneOffset?.totalSeconds),
    };
  }

  static transformSteps(
    count: number,
    date: number
  ): {
    type: MetricType;
    value: number;
    unit: string;
    date: number;
    timezone: string;
  } {
    DataValidator.validateMetricValue(MetricType.STEPS, count);

    return {
      type: MetricType.STEPS,
      value: count,
      unit: 'steps',
      date,
      timezone: TimestampConverter.getTimezone(date),
    };
  }

  static deduplicateRecords<T extends { date: number }>(records: T[]): T[] {
    const seen = new Set<number>();
    return records.filter((record) => {
      if (seen.has(record.date)) {
        return false;
      }

      seen.add(record.date);
      return true;
    });
  }

  static sortRecordsByDate<T extends { date: number }>(records: T[], descending = true): T[] {
    return records.sort((a, b) => (descending ? b.date - a.date : a.date - b.date));
  }
}
