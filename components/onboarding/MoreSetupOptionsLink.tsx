import { useRouter } from 'expo-router';
import { TextButton } from 'platework/src/components/TextButton';
import { useTranslation } from 'react-i18next';

import { useSettings } from '@/hooks/useSettings';
import {
  onboardingScreens,
  type PersonalizedScreen,
  SETUP_METHOD_ROUTE,
  toHref,
} from '@/utils/onboardingRoutes';

export function MoreSetupOptionsLink({ screen }: { screen: PersonalizedScreen }) {
  const { t } = useTranslation();
  const router = useRouter();
  const { trackingFocus } = useSettings();

  if (onboardingScreens('quick', trackingFocus)[0] !== screen) {
    return null;
  }

  return (
    <TextButton
      label={t('onboarding.quickSetup.moreOptions')}
      tone="muted"
      align="center"
      testID="quick-more-setup-options"
      onPress={() => router.navigate(toHref(`${SETUP_METHOD_ROUTE}?focus=${trackingFocus}`))}
    />
  );
}
