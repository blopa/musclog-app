import { useRouter } from 'expo-router';
import { useEffect } from 'react';

import { isOnboardingCompleted } from '@/utils/onboardingService';
import { OPEN_LINK_ROUTES, parseOpenFragment } from '@/utils/openLink';
import { setPendingOpenLink } from '@/utils/openLinkInbox';

export default function OpenLinkInWebApp() {
  const router = useRouter();

  useEffect(() => {
    let cancelled = false;

    const handOver = async () => {
      const link = parseOpenFragment(window.location.hash);
      const completed = await isOnboardingCompleted();
      if (cancelled) {
        return;
      }

      if (link && completed) {
        setPendingOpenLink(link);
        router.replace(OPEN_LINK_ROUTES[link.kind] as never);
        return;
      }

      router.replace('/app');
    };

    void handOver();

    return () => {
      cancelled = true;
    };
  }, [router]);

  return null;
}
