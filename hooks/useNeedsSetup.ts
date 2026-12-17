import { useRouter } from 'expo-router';
import { useCallback } from 'react';

import { useUser } from '@/hooks/useUser';
import { SETUP_METHOD_ROUTE, toHref } from '@/utils/onboardingRoutes';

export function useNeedsSetup() {
  const router = useRouter();
  const { user, isLoading } = useUser();
  const finishSetup = useCallback(() => router.navigate(toHref(SETUP_METHOD_ROUTE)), [router]);

  return { needsSetup: !isLoading && user === null, finishSetup };
}
