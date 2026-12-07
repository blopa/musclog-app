import '@/lang/lang';

import { usePathname, useRootNavigationState, useRouter } from 'expo-router';
import { useEffect } from 'react';

import { SplashLoading } from '@/components/SplashLoading';
import { LegacyForward } from '@/components/website/LegacyForward';
import { fixedPageMetadata } from '@/components/website/websiteMetadata';
import { isProduction } from '@/utils/app';
import { runEntryOnboardingRedirect } from '@/utils/entryOnboardingRedirect';
import { inBackground } from '@/utils/inBackground';

export function generateMetadata() {
  return fixedPageMetadata('home');
}

export default function Index() {
  const router = useRouter();
  const pathname = usePathname();
  const navigationState = useRootNavigationState();

  useEffect(() => {
    if (isProduction() || !navigationState?.key) {
      return;
    }

    inBackground(
      runEntryOnboardingRedirect(router, 'index.web', pathname),
      'WebEntry.runEntryOnboardingRedirect'
    );
  }, [navigationState?.key, pathname, router]);

  if (isProduction()) {
    return <LegacyForward to="/en" />;
  }

  return <SplashLoading />;
}
