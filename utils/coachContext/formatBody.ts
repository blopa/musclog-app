import type { Units } from '@/constants/settings';
import { coachDayLabel } from '@/utils/coachContext/dayLabel';
import type { ContextText } from '@/utils/coachContext/types';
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

const HEADING = 'Body, from the app (latest readings; use only these numbers):';

function oneDecimal(value: number): number {
  return Math.round(value * 10) / 10;
}

export function formatBody(input: BodyInput): ContextText | null {
  const weightText = input.weight
    ? `- Latest weight: ${oneDecimal(kgToDisplay(input.weight.kg, input.units))} ${getWeightUnit(input.units)}, weighed ${coachDayLabel(input.weight.day)}.`
    : null;
  const trend = weightLine(input.weightChange);
  const weightLines = [weightText, trend].filter((line): line is string => line != null);
  const readings = input.measurements.map((measurement) => ({
    summary: `${measurement.label}: ${oneDecimal(cmToDisplay(measurement.value, input.units))} ${getHeightUnit(input.units)}`,
    timing: `measured ${coachDayLabel(measurement.day)}`,
  }));

  if (input.bodyFatPercent) {
    readings.push({
      summary: `Body fat: ${oneDecimal(input.bodyFatPercent.value)}%`,
      timing: `logged ${coachDayLabel(input.bodyFatPercent.day)}`,
    });
  }

  if (weightLines.length === 0 && readings.length === 0) {
    return null;
  }

  const condensed =
    readings.length > 0 ? [`- ${readings.map((reading) => reading.summary).join('; ')}.`] : [];
  const details = readings.map((reading) => `- ${reading.summary}, ${reading.timing}.`);

  return {
    short: [HEADING, ...weightLines, ...condensed].join('\n'),
    long: [HEADING, ...weightLines, ...details].join('\n'),
  };
}
