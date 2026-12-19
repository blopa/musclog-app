import { useCallback, useState } from 'react';
import { type LayoutChangeEvent, useWindowDimensions } from 'react-native';

export function useMeasuredWidth() {
  const { fontScale } = useWindowDimensions();
  const [width, setWidth] = useState<number | null>(null);
  const onLayout = useCallback((event: LayoutChangeEvent) => {
    const next = event.nativeEvent.layout.width;
    // Hidden and mounting views can report zero; keep the last usable allocation.
    if (Number.isFinite(next) && next > 0) {
      setWidth(next);
    }
  }, []);

  return { width, fontScale, onLayout };
}
