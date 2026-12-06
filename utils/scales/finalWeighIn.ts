import { BROADCAST_ADAPTER_NAMES } from '@/utils/scales/broadcast/decodeBroadcast';
import type { BroadcastFamily } from '@/utils/scales/broadcast/types';
import type { WeighInEvent } from '@/utils/scales/broadcastWeighIn';
import { bodyFatPercentFromImpedance, type ImpedanceSex } from '@/utils/scales/impedanceBodyFat';
import type { FinalWeighIn } from '@/utils/scales/types';
import type { WeighInInput } from '@/utils/scales/weighInMachine';

const BODY_FAT_STEPS_PER_PERCENT = 10;

export interface BroadcastBody {
  heightCm: number;
  sex: ImpedanceSex;
  trained: boolean;
}

export interface BroadcastFinalInput {
  family: BroadcastFamily;
  weightKg: number;
  measuredAt: number;
  impedanceOhm?: number | null;
  body?: BroadcastBody | null;
}

export interface LiveReadOutcome {
  adapterName: string;
  weightKg: number;
  impedanceOhm: number;
  metrics: Record<string, number | string | boolean | null>;
}

export function finalFromBroadcast(input: BroadcastFinalInput): FinalWeighIn {
  const impedanceOhm = input.impedanceOhm ?? null;
  const composition: FinalWeighIn['composition'] = {};
  if (impedanceOhm !== null && input.body) {
    const percent = bodyFatPercentFromImpedance({
      heightCm: input.body.heightCm,
      weightKg: input.weightKg,
      ohms: impedanceOhm,
      sex: input.body.sex,
      trained: input.body.trained,
    });
    if (percent !== null) {
      composition.bodyFat = {
        value: Math.round(percent * BODY_FAT_STEPS_PER_PERCENT) / BODY_FAT_STEPS_PER_PERCENT,
        method: 'impedanceEquation',
      };
    }
  }

  return {
    adapter: BROADCAST_ADAPTER_NAMES[input.family],
    measuredAt: input.measuredAt,
    fromScaleClock: false,
    fromMemory: false,
    weightKg: input.weightKg,
    impedanceOhm,
    composition,
    userSlot: null,
  };
}

export function finalFromLiveRead(outcome: LiveReadOutcome, measuredAt: number): FinalWeighIn {
  const impedanceOhm = outcome.impedanceOhm > 0 ? outcome.impedanceOhm : null;
  const bodyFat = outcome.metrics.bodyFatPercent;
  const composition: FinalWeighIn['composition'] = {};
  if (impedanceOhm !== null && typeof bodyFat === 'number' && Number.isFinite(bodyFat)) {
    composition.bodyFat = { value: bodyFat, method: 'impedanceEstimate' };
  }

  return {
    adapter: outcome.adapterName,
    measuredAt,
    fromScaleClock: false,
    fromMemory: false,
    weightKg: outcome.weightKg,
    impedanceOhm,
    composition,
    userSlot: null,
  };
}

export function inputFromBroadcastEvent(
  event: WeighInEvent,
  context: Omit<BroadcastFinalInput, 'weightKg'>
): WeighInInput {
  switch (event.kind) {
    case 'live':
      return { type: 'live', weightKg: event.weightKg };
    case 'final':
      return {
        type: 'final',
        reading: finalFromBroadcast({ ...context, weightKg: event.weightKg }),
      };
    case 'idle':
      return { type: 'idle' };
  }
}
