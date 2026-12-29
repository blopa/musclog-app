import { Button } from 'platework/src/components/Button';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';

const STEP_KEYS = [
  'devices.setup.stepPower',
  'devices.setup.stepNear',
  'devices.setup.stepOtherApp',
];

export function SetupPrepare({ onContinue }: { onContinue: () => void }) {
  const { t } = useTranslation();
  const { formatInteger } = useFormatAppNumber();

  return (
    <View className="gap-6">
      <Text accessibilityRole="header" className="text-2xl font-bold text-text-primary">
        {t('devices.setup.prepareTitle')}
      </Text>
      <View className="gap-4">
        {STEP_KEYS.map((key, index) => (
          <View key={key} className="flex-row items-start gap-3">
            <Text className="w-5 text-base font-semibold tabular-nums text-text-secondary">
              {formatInteger(index + 1)}
            </Text>
            <Text className="min-w-0 flex-1 text-base text-text-primary">{t(key)}</Text>
          </View>
        ))}
      </View>
      <Text className="text-sm text-text-secondary">{t('devices.setup.privacy')}</Text>
      <Button
        label={t('devices.setup.continue')}
        width="full"
        onPress={onContinue}
        testID="device-setup-continue"
      />
    </View>
  );
}
