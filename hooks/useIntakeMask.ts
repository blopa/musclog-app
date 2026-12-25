import { useMemo } from 'react';

import { useSettings } from '@/hooks/useSettings';
import { blurFilter } from '@/utils/blurFilter';

export function useIntakeMask() {
  const { intuitiveEatingMode: isHidden } = useSettings();

  return useMemo(
    () => ({
      isHidden,
      mask: <Value, Placeholder>(value: Value, placeholder: Placeholder) =>
        isHidden ? placeholder : value,
      blur: (radius: number) => (isHidden ? blurFilter(radius) : undefined),
    }),
    [isHidden]
  );
}
