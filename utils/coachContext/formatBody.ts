import type { Units } from '@/constants/settings';
import { coachDayLabel } from '@/utils/coachContext/dayLabel';
import type { ContextText } from '@/utils/coachContext/types';
import { type CoachSnapshotInput, weightLine } from '@/utils/coachSnapshot';
import { prompts, promptText } from '@/utils/promptText';
import { promptUnit } from '@/utils/promptUnit';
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

function oneDecimal(value: number): number {
  return Math.round(value * 10) / 10;
}

export function formatBody(input: BodyInput): ContextText | null {
  const weightText = input.weight
    ? promptText(prompts.coachContext.body.latestWeight, {
        weight: oneDecimal(kgToDisplay(input.weight.kg, input.units)),
        unit: promptUnit(getWeightUnit(input.units)),
        day: coachDayLabel(input.weight.day),
      })
    : null;
  const trend = weightLine(input.weightChange);
  const weightLines = [weightText, trend].filter((line): line is string => line != null);
  const readings = input.measurements.map((measurement) => ({
    summary: promptText(prompts.coachContext.body.measurement, {
      label: measurement.label,
      value: oneDecimal(cmToDisplay(measurement.value, input.units)),
      unit: promptUnit(getHeightUnit(input.units)),
    }),
    timing: promptText(prompts.coachContext.body.measuredOn, {
      day: coachDayLabel(measurement.day),
    }),
  }));

  if (input.bodyFatPercent) {
    readings.push({
      summary: promptText(prompts.coachContext.body.bodyFat, {
        value: oneDecimal(input.bodyFatPercent.value),
      }),
      timing: promptText(prompts.coachContext.body.loggedOn, {
        day: coachDayLabel(input.bodyFatPercent.day),
      }),
    });
  }

  if (weightLines.length === 0 && readings.length === 0) {
    return null;
  }

  const condensed =
    readings.length > 0 ? [`- ${readings.map((reading) => reading.summary).join('; ')}.`] : [];
  const details = readings.map((reading) => `- ${reading.summary}, ${reading.timing}.`);

  const { heading } = prompts.coachContext.body;

  return {
    short: [heading, ...weightLines, ...condensed].join('\n'),
    long: [heading, ...weightLines, ...details].join('\n'),
  };
}
