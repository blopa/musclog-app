import { ArrowLeft } from 'lucide-react-native';
import type { BackButtonProps } from 'platework/src/components/BackButton';
import { IconButton } from 'platework/src/components/IconButton';
import { useTranslation } from 'react-i18next';

export function FlatBackButton({ onPress, testID, accessibilityLabel }: BackButtonProps) {
  const { t } = useTranslation();

  return (
    <IconButton
      icon={ArrowLeft}
      variant="ghost"
      accessibilityLabel={accessibilityLabel ?? t('common.back')}
      onPress={onPress}
      testID={testID}
    />
  );
}
