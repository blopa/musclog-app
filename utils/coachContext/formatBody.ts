import type { Units } from '@/constants/settings';
import { coachDayLabel } from '@/utils/coachContext/dayLabel';
import type { ContextBlock } from '@/utils/coachContext/types';
import { type CoachSnapshotInput, weightLine } from '@/utils/coachSnapshot';
import { cmToDisplay, kgToDisplay } from '@/utils/unitConversion';
import { getHeightUnit, getWeightUnit } from '@/utils/units';

export type BodyReading = { value: number; day: Date };

export type BodyMeasurementReading = BodyReading & { label: string };

export type BodyInput = {
  units: Units;
  weight: { kg: number; day: Date } | null;
  weightChange: CoachSnapshotInput['weightChange'];
  measurements: BodyMeasurementReading[];
  bodyFatPercent: BodyReading | null;
};

export type BodyText = Pick<ContextBlock, 'short' | 'long'>;

const HEADING = 'Body, from the app (latest readings; use only these numbers):';

function oneDecimal(value: number): number {
  return Math.round(value * 10) / 10;
}

export function formatBody(input: BodyInput): BodyText | null {
  const weightText = input.weight
    ? `- Latest weight: ${oneDecimal(kgToDisplay(input.weight.kg, input.units))} ${getWeightUnit(input.units)}, weighed ${coachDayLabel(input.weight.day)}.`
    : null;
  const trend = weightLine({
    targets: null,
    eatenToday: null,
    loggedFoodToday: false,
    weightChange: input.weightChange,
    workout: null,
    trainingWeek: null,
  });
  const short = [weightText, trend].filter((line): line is string => line != null);

  if (short.length === 0) {
    return null;
  }

  const measurementLines = input.measurements.map(
    (measurement) =>
      `- ${measurement.label}: ${oneDecimal(cmToDisplay(measurement.value, input.units))} ${getHeightUnit(input.units)}, measured ${coachDayLabel(measurement.day)}.`
  );
  const fatLine = input.bodyFatPercent
    ? [
        `- Body fat: ${oneDecimal(input.bodyFatPercent.value)}%, logged ${coachDayLabel(input.bodyFatPercent.day)}.`,
      ]
    : [];

  return {
    short: [HEADING, ...short].join('\n'),
    long: [HEADING, ...short, ...measurementLines, ...fatLine].join('\n'),
  };
}
