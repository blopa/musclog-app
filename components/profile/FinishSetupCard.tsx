import { Button } from 'platework/src/components/Button';
import { GenericCard } from 'platework/src/components/GenericCard';
import { useDisplayFont } from 'platework/src/hooks/useDisplayFont';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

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
