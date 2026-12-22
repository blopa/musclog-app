import { useMemo } from 'react';

import { useComebackOffer } from '@/hooks/useComebackOffer';
import { useComebackState } from '@/hooks/useComebackState';
import { useFreshStart, type UseFreshStartResult } from '@/hooks/useFreshStart';
import { isComebackRunning } from '@/utils/comeback/lapse';
import { pickRestartSlot, type RestartSlot } from '@/utils/restartOffer';

export type UseRestartSlotResult = {
  slot: RestartSlot | null;
  freshStart: UseFreshStartResult;
};

export function useRestartSlot(comebackAllowed: boolean): UseRestartSlotResult {
  const freshStart = useFreshStart();
  const { state, today } = useComebackState();
  const { lapse } = useComebackOffer();
  const comebackRunning = isComebackRunning(state, lapse, today);
  const freshStartVisible = freshStart.view.kind !== 'hidden';

  return useMemo(
    () => ({
      slot: pickRestartSlot({ comebackAllowed, comebackRunning, freshStartVisible }),
      freshStart,
    }),
    [comebackAllowed, comebackRunning, freshStartVisible, freshStart]
  );
}
