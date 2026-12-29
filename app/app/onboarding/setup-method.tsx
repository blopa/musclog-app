import { useLocalSearchParams, useRouter } from 'expo-router';
import { Bot, type LucideIcon, Settings2, Zap } from 'lucide-react-native';
import { Button } from 'platework/src/components/Button';
import { useIsCramped } from 'platework/src/hooks/useIsCramped';
import { isPlated } from 'platework/src/theme/skin';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { OnboardingScrollScaffold } from '@/components/onboarding/OnboardingScrollScaffold';
import { ScreenHeader } from '@/components/theme/ScreenHeader';
import { parseTrackingFocus, type TrackingFocus } from '@/constants/trackingFocus';
import { useSettings } from '@/hooks/useSettings';
import { useTheme } from '@/hooks/useTheme';
import {
  aiSetupRoute,
  onboardingRoute,
  onboardingScreens,
  onboardingStepCount,
  toHref,
} from '@/utils/onboardingRoutes';

const PERSONALIZED_NOTE_KEYS = {
  both: 'onboarding.setupMethod.personalizedNote.both',
  workout: 'onboarding.setupMethod.personalizedNote.workout',
  nutrition: 'onboarding.setupMethod.personalizedNote.nutrition',
} as const satisfies Record<TrackingFocus, string>;

type SetupOptionProps = {
  label: string;
  note: string;
  icon: LucideIcon;
  variant: 'gradientCta' | 'outline';
  testID?: string;
  onPress: () => void;
};

function SetupOption({ label, note, icon, variant, testID, onPress }: SetupOptionProps) {
  const theme = useTheme();
  const isCramped = useIsCramped();

  return (
    <View className="gap-1.5">
      <Button
        label={label}
        onPress={onPress}
        icon={isCramped ? undefined : icon}
        iconPosition="left"
        variant={variant}
        size="md"
        width="full"
        testID={testID}
      />
      <Text
        className="text-center"
        style={{
          color: isPlated(theme.skin) ? theme.colors.text.secondary : theme.colors.text.tertiary,
          fontSize: theme.typography.fontSize.xs,
        }}
      >
        {note}
      </Text>
    </View>
  );
}

export default function SetupMethodScreen() {
  const theme = useTheme();
  const { t } = useTranslation();
  const router = useRouter();
  const { trackingFocus: storedFocus } = useSettings();
  const { focus: focusParam } = useLocalSearchParams<{ focus?: string }>();
  const trackingFocus = parseTrackingFocus(focusParam, storedFocus);

  const personalizedSteps = t('onboarding.setupMethod.steps', {
    count: onboardingStepCount('personalized', trackingFocus),
  });
  const quickSteps = t('onboarding.setupMethod.steps', {
    count: onboardingStepCount('quick', trackingFocus),
  });

  return (
    <OnboardingScrollScaffold header={<ScreenHeader title={t('onboarding.setupMethod.title')} />}>
      <View className="w-full max-w-md gap-6 self-center px-6 pt-6">
        <Text
          style={{
            color: theme.colors.text.secondary,
            fontSize: theme.typography.fontSize.sm,
          }}
        >
          {t('onboarding.setupMethod.subtitle')}
        </Text>

        <View className="gap-4">
          <SetupOption
            testID="setup-method-personalized"
            label={t('onboarding.landing.personalizedSetup')}
            note={t('common.joinBullet', {
              first: personalizedSteps,
              second: t(PERSONALIZED_NOTE_KEYS[trackingFocus]),
            })}
            icon={Settings2}
            variant="gradientCta"
            onPress={() => router.navigate('/app/onboarding/personalized-preferences')}
          />
          <SetupOption
            testID="setup-method-quick"
            label={t('onboarding.landing.quickSetup')}
            note={t('common.joinBullet', {
              first: quickSteps,
              second: t('onboarding.landing.quickSetupSubtitle'),
            })}
            icon={Zap}
            variant="outline"
            onPress={() => {
              const firstScreen = onboardingScreens('quick', trackingFocus)[0];
              router.navigate(toHref(onboardingRoute('quick', trackingFocus, firstScreen)));
            }}
          />
          <SetupOption
            testID="setup-method-ai"
            label={t('onboarding.landing.aiSetup')}
            note={t('onboarding.landing.aiSetupSubtitle')}
            icon={Bot}
            variant="outline"
            onPress={() => router.navigate(toHref(aiSetupRoute('setup', 'onboarding')))}
          />
        </View>
      </View>
    </OnboardingScrollScaffold>
  );
}
