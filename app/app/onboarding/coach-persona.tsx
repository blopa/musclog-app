import { useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { CoachPersonaPicker } from '@/components/coach/CoachPersonaPicker';
import { MaybeLaterButton } from '@/components/MaybeLaterButton';
import { OnboardingScrollScaffold } from '@/components/onboarding/OnboardingScrollScaffold';
import { QuickSetupProgressBar } from '@/components/QuickSetupProgressBar';
import { Button } from '@/components/theme/Button';
import { tracksNutrition } from '@/constants/trackingFocus';
import { useSettings } from '@/hooks/useSettings';
import { useTheme } from '@/hooks/useTheme';
import {
  personalizedFirstWorkoutRoute,
  personalizedResultsRoute,
  personalizedTotalFromParam,
} from '@/utils/onboardingRoutes';

export default function CoachPersonaScreen() {
  const theme = useTheme();
  const { t } = useTranslation();
  const router = useRouter();
  const { trackingFocus } = useSettings();

  const { quickStep, quickTotal } = useLocalSearchParams<{
    quickStep?: string;
    quickTotal?: string;
  }>();

  const quickStepNum = quickStep ? Number(quickStep) : null;
  const quickTotalNum = personalizedTotalFromParam(quickTotal, trackingFocus);

  const handleContinue = () => {
    const nextRoute = tracksNutrition(trackingFocus)
      ? personalizedResultsRoute(quickTotalNum)
      : personalizedFirstWorkoutRoute(quickTotalNum);
    router.navigate(nextRoute as never);
  };

  const footer = (
    <>
      <Button
        label={t('onboarding.coachPersona.continue')}
        onPress={handleContinue}
        variant="gradientCta"
        size="md"
        width="full"
      />
      <MaybeLaterButton onPress={handleContinue} text={t('onboarding.coachPersona.keepLoggy')} />
    </>
  );

  return (
    <OnboardingScrollScaffold
      header={
        quickStepNum != null ? (
          <QuickSetupProgressBar current={quickStepNum} total={quickTotalNum} />
        ) : null
      }
      footer={footer}
    >
      <View className="gap-6 px-6 pt-6">
        <View className="gap-2">
          <Text className="text-2xl font-bold" style={{ color: theme.colors.text.primary }}>
            {t('onboarding.coachPersona.title')}
          </Text>
          <Text
            style={{
              color: theme.colors.text.secondary,
              fontSize: theme.typography.fontSize.sm,
            }}
          >
            {t('onboarding.coachPersona.subtitle')}
          </Text>
        </View>

        <CoachPersonaPicker />
      </View>
    </OnboardingScrollScaffold>
  );
}
