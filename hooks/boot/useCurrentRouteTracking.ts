import { useSegments } from 'expo-router';
import { useEffect } from 'react';

import { setCurrentRoute } from '@/utils/currentRoute';

export function useCurrentRouteTracking() {
  const segments = useSegments();

  useEffect(() => {
    setCurrentRoute(segments);
  }, [segments]);
}
