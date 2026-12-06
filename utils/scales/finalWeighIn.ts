import type { WeighInEvent } from '@/utils/scales/broadcastWeighIn';
import type { FinalWeighIn } from '@/utils/scales/types';
import type { WeighInInput } from '@/utils/scales/weighInMachine';

export const QN_BROADCAST_ADAPTER = 'QN Scale';

export interface LiveReadOutcome {
  adapterName: string;
  weightKg: number;
  impedanceOhm: number;
  metrics: Record<string, number | string | boolean | null>;
}

export function finalFromBroadcast(weightKg: number, measuredAt: number): FinalWeighIn {
  return {
    adapter: QN_BROADCAST_ADAPTER,
    measuredAt,
    fromScaleClock: false,
    fromMemory: false,
    weightKg,
    impedanceOhm: null,
    composition: {},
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

export function inputFromBroadcastEvent(event: WeighInEvent, now: number): WeighInInput {
  switch (event.kind) {
    case 'live':
      return { type: 'live', weightKg: event.weightKg };
    case 'final':
      return { type: 'final', reading: finalFromBroadcast(event.weightKg, now) };
    case 'idle':
      return { type: 'idle' };
  }
}
