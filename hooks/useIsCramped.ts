import { useWindowDimensions } from 'react-native';

import { isCrampedLayout } from '@/utils/crampedLayout';

export function useIsCramped(): boolean {
  const { width, fontScale } = useWindowDimensions();

  return isCrampedLayout(width, fontScale);
}
