import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { TextButton } from '@/components/theme/TextButton';

type DraftRestoredNoticeProps = {
  onStartOver: () => void;
};

export function DraftRestoredNotice({ onStartOver }: DraftRestoredNoticeProps) {
  const { t } = useTranslation();

  return (
    <View className="flex-row flex-wrap items-center justify-between gap-x-4">
      <Text className="text-sm text-text-secondary">{t('common.draft.restored')}</Text>
      <TextButton label={t('common.draft.startOver')} onPress={onStartOver} />
    </View>
  );
}
