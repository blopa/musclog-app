import { UserMetricService } from '@/database/services/UserMetricService';
import { readWeightChange } from '@/services/coachSnapshot';
import { attempt } from '@/utils/attempt';
import { bothForms } from '@/utils/coachContext/contextSources';
import {
  type BodyMeasurementReading,
  type BodyReading,
  formatBody,
} from '@/utils/coachContext/formatBody';
import type { Retriever } from '@/utils/coachContext/types';
import { prompts } from '@/utils/promptText';
import { storedHeightToCm, storedWeightToKg } from '@/utils/unitConversion';

const MEASUREMENTS = ['waist', 'chest', 'hips', 'arms', 'thighs', 'neck'] as const;

type Stored = { value: number; unit: string | undefined; day: Date };

async function latestStored(type: string): Promise<Stored | null> {
  const metric = await UserMetricService.getLatest(type);
  if (!metric) {
    return null;
  }

  const decrypted = await metric.getDecrypted();

  return { value: decrypted.value, unit: decrypted.unit, day: new Date(metric.date) };
}

async function latestWeight(): Promise<{ kg: number; day: Date } | null> {
  const stored = await latestStored('weight');

  return stored
    ? { kg: storedWeightToKg(stored.value, stored.unit ?? 'kg'), day: stored.day }
    : null;
}

async function latestMeasurements(): Promise<BodyMeasurementReading[]> {
  const readings = await Promise.all(
    MEASUREMENTS.map((type) =>
      attempt<BodyMeasurementReading | null>(
        `body.${type}`,
        async () => {
          const stored = await latestStored(type);

          return stored
            ? {
                label: prompts.coachContext.body.measurementLabels[type],
                value: storedHeightToCm(stored.value, stored.unit),
                day: stored.day,
              }
            : null;
        },
        null
      )
    )
  );

  return readings.filter((reading): reading is BodyMeasurementReading => reading != null);
}

async function latestBodyFat(): Promise<BodyReading | null> {
  const stored = await latestStored('body_fat');

  return stored ? { value: stored.value, day: stored.day } : null;
}

export const retrieveBody: Retriever = async (request) => {
  const [weight, weightChange, measurements, bodyFatPercent] = await Promise.all([
    attempt('body.weight', latestWeight, null),
    attempt('body.weightChange', () => readWeightChange(request.now), null),
    attempt('body.measurements', latestMeasurements, []),
    attempt('body.bodyFat', latestBodyFat, null),
  ]);

  const text = formatBody({
    units: request.units,
    weight,
    weightChange,
    measurements,
    bodyFatPercent,
  });

  return text ? { ...text, sources: bothForms({ kind: 'body' }) } : null;
};
