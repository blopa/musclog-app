import classNames from 'classnames';
import { MoreVertical } from 'lucide-react-native';
import { getMenuButtonSizeConfig, type MenuButtonProps } from 'platework/src/components/MenuButton';
import { useTheme } from 'platework/src/hooks/useTheme';
import { Pressable } from 'react-native';

export function FlatMenuButton({
  onPress,
  icon: Icon = MoreVertical,
  size = 'md',
  color,
  className = '',
  style,
  accessibilityLabel,
  testID,
}: MenuButtonProps) {
  const theme = useTheme();
  const sizeConfig = getMenuButtonSizeConfig(theme);
  const config = sizeConfig[size];
  const iconColor = color || theme.colors.text.secondary;

  return (
    <Pressable
      className={classNames(
        'items-center justify-center',
        config.touchableSize,
        config.padding,
        className
      )}
      onPress={onPress}
      style={style}
      hitSlop={12}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      testID={testID}
    >
      <Icon size={config.iconSize} color={iconColor} />
    </Pressable>
  );
}
