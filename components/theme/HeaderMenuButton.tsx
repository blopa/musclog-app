import { MoreVertical } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';

import { IconButton, type IconButtonSize } from '@/components/theme/IconButton';
import { useTheme } from '@/hooks/useTheme';

type HeaderMenuButtonProps = {
  onPress: () => void;
  accessibilityLabel?: string;
  flatInk?: string;
  size?: IconButtonSize;
  testID?: string;
};

export function HeaderMenuButton({
  onPress,
  accessibilityLabel,
  flatInk,
  size,
  testID,
}: HeaderMenuButtonProps) {
  const theme = useTheme();
  const { t } = useTranslation();

  return (
    <IconButton
      icon={MoreVertical}
      variant="header"
      size={size}
      flatInk={flatInk ?? theme.colors.text.secondary}
      accessibilityLabel={accessibilityLabel ?? t('common.a11y.moreOptions')}
      onPress={onPress}
      testID={testID}
    />
  );
}
