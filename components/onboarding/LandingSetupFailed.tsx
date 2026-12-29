import { Button } from 'platework/src/components/Button';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

export type LandingSetupFailedProps = {
  onRetry: () => void;
};

export function LandingSetupFailed({ onRetry }: LandingSetupFailedProps) {
  const { t } = useTranslation();

  return (
    <View className="items-center gap-4" testID="onboarding-setup-failed">
      <Text accessibilityRole="alert" className="text-center text-base text-text-primary">
        {t('onboarding.landing.setupFailed')}
      </Text>
      <Button
        label={t('common.tryAgain')}
        variant="accent"
        size="md"
        width="full"
        onPress={onRetry}
        testID="onboarding-setup-retry"
      />
    </View>
  );
}
