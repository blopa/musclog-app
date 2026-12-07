import { z } from 'zod';

import {
  type CompositionMetric,
  type FinalWeighIn,
  MEASUREMENT_METHODS,
  type ScaleComposition,
} from '@/utils/scales/types';

const compositionEntry = z.strictObject({
  value: z.number().finite(),
  method: z.enum(MEASUREMENT_METHODS),
});

const payloadSchema = z.strictObject({
  adapter: z.string(),
  measuredAt: z.number().finite(),
  fromScaleClock: z.boolean(),
  fromMemory: z.boolean(),
  weightKg: z.number().finite(),
  impedanceOhm: z.number().finite().nullable(),
  composition: z.strictObject({
    bodyFat: compositionEntry.optional(),
    muscleMass: compositionEntry.optional(),
    leanMass: compositionEntry.optional(),
    water: compositionEntry.optional(),
    boneMass: compositionEntry.optional(),
    visceralFat: compositionEntry.optional(),
  }),
  userSlot: z.number().int().nullable(),
});

export function serializeLedgerPayload(reading: FinalWeighIn): string {
  return JSON.stringify(payloadSchema.parse(reading));
}

export function parseLedgerPayload(json: string): FinalWeighIn | null {
  let raw: unknown;
  try {
    raw = JSON.parse(json);
  } catch {
    return null;
  }

  const parsed = payloadSchema.safeParse(raw);
  if (!parsed.success) {
    return null;
  }

  const composition: Partial<Record<CompositionMetric, ScaleComposition>> = {};
  for (const [metric, entry] of Object.entries(parsed.data.composition)) {
    if (entry) {
      composition[metric as CompositionMetric] = entry;
    }
  }

  return { ...parsed.data, composition };
}
