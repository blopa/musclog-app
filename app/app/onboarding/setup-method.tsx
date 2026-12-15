import { useRouter } from 'expo-router';
import { Bot, type LucideIcon, Settings2, Zap } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { OnboardingScrollScaffold } from '@/components/onboarding/OnboardingScrollScaffold';
import { Button } from '@/components/theme/Button';
import { ScreenHeader } from '@/components/theme/ScreenHeader';
import { useSettings } from '@/hooks/useSettings';
import { useTheme } from '@/hooks/useTheme';
import { aiSetupRoute, onboardingStepCount } from '@/utils/onboardingRoutes';
import { isPlated } from '@/utils/skin';

type SetupOptionProps = {
  label: string;
  labelAccessory?: string;
  note: string;
  icon: LucideIcon;
  variant: 'gradientCta' | 'outline';
  testID?: string;
  onPress: () => void;
};

function SetupOption({
  label,
  labelAccessory,
  note,
  icon,
  variant,
  testID,
  onPress,
}: SetupOptionProps) {
  const theme = useTheme();

  return (
    <View className="gap-1.5">
      <Button
        label={label}
        labelAccessory={labelAccessory}
        onPress={onPress}
        icon={icon}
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
  const { trackingFocus } = useSettings();

  const personalizedSteps = onboardingStepCount('personalized', trackingFocus);
  const quickSteps = onboardingStepCount('quick', trackingFocus);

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
            labelAccessory={t('onboarding.setupMethod.steps', { count: personalizedSteps })}
            note={t('onboarding.landing.personalizedSetupSubtitle')}
            icon={Settings2}
            variant="gradientCta"
            onPress={() => router.navigate('/app/onboarding/personalized-preferences')}
          />
          <SetupOption
            testID="setup-method-quick"
            label={t('onboarding.landing.quickSetup')}
            labelAccessory={t('onboarding.setupMethod.steps', { count: quickSteps })}
            note={t('onboarding.landing.quickSetupSubtitle')}
            icon={Zap}
            variant="outline"
            onPress={() => router.navigate('/app/onboarding/quick-preferences')}
          />
          <SetupOption
            testID="setup-method-ai"
            label={t('onboarding.landing.aiSetup')}
            note={t('onboarding.landing.aiSetupSubtitle')}
            icon={Bot}
            variant="outline"
            onPress={() => router.navigate(aiSetupRoute('setup', 'onboarding') as never)}
          />
        </View>
      </View>
    </OnboardingScrollScaffold>
  );
}
