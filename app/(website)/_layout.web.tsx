import '@/database';
import '@/global.css';
import '@/lang/lang';

import { Slot, usePathname } from 'expo-router';

import { LegacyForward } from '@/components/website/LegacyForward';
import { legacyForwardPath } from '@/components/website/localeRoutes';
import { useWebsiteLanguage } from '@/components/website/WebsiteLanguage';
import { WebsiteShell } from '@/components/website/WebsiteShell';

export default function WebsiteLayout() {
  useWebsiteLanguage();
  const forwardTo = legacyForwardPath(usePathname());

  if (forwardTo) {
    return <LegacyForward to={forwardTo} />;
  }

  return (
    <WebsiteShell>
      <Slot />
    </WebsiteShell>
  );
}
