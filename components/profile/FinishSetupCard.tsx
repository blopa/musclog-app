import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { GenericCard } from '@/components/cards/GenericCard';
import { Button } from '@/components/theme/Button';
import { useDisplayFont } from '@/hooks/useDisplayFont';

type FinishSetupCardProps = {
  onPress: () => void;
};

export function FinishSetupCard({ onPress }: FinishSetupCardProps) {
  const { t } = useTranslation();
  const displayFont = useDisplayFont();

  return (
    <View className="mb-6 px-4">
      <GenericCard variant="raised">
        <View className="gap-3 p-4">
          <View className="gap-1">
            <Text className="text-lg font-semibold text-text-primary" style={displayFont}>
              {t('profile.finishSetup.title')}
            </Text>
            <Text className="text-sm text-text-secondary">{t('profile.finishSetup.body')}</Text>
          </View>
          <Button
            label={t('common.finishSetup')}
            variant="accent"
            size="sm"
            width="full"
            onPress={onPress}
            testID="profile-finish-setup"
          />
        </View>
      </GenericCard>
    </View>
  );
}
