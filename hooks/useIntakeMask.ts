import { useMemo } from 'react';

import { useSettings } from '@/hooks/useSettings';
import { INTAKE_BLUR, INTAKE_HEAVY_BLUR } from '@/utils/blurFilter';

export function useIntakeMask() {
  const { intuitiveEatingMode: isHidden } = useSettings();

  return useMemo(
    () => ({
      isHidden,
      mask: <Value extends string | number>(value: Value): Value =>
        isHidden ? ((typeof value === 'number' ? 0 : '0') as Value) : value,
      blur: isHidden ? INTAKE_BLUR : undefined,
      heavyBlur: isHidden ? INTAKE_HEAVY_BLUR : undefined,
    }),
    [isHidden]
  );
}
