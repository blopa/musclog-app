import { TextButton } from 'platework/src/components/TextButton';
import { SkinBox } from 'platework/src/skin/SkinBox';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { useTheme } from '@/hooks/useTheme';

export function ReadAsMealNotice({ onChange }: { onChange: () => void }) {
  const theme = useTheme();
  const { t } = useTranslation();

  return (
    <SkinBox
      tone="info"
      className="rounded-control px-3 py-2"
      style={{ backgroundColor: theme.colors.background.card }}
    >
      <View className="flex-row flex-wrap items-center justify-between gap-2">
        <Text accessibilityLiveRegion="polite" className="min-w-0 shrink text-sm text-text-primary">
          {t('food.photoChoice.readAsMeal')}
        </Text>
        <TextButton
          label={t('food.photoChoice.change')}
          onPress={onChange}
          testID="read-as-meal-change"
        />
      </View>
    </SkinBox>
  );
}
