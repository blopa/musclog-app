import classNames from 'classnames';
import { LucideIcon, MoreVertical } from 'lucide-react-native';
import { Pressable, ViewStyle } from 'react-native';

import {
  isOverflowMenuIcon,
  PlatedOverflowMenuKey,
} from '@/components/theme/PlatedOverflowMenuKey';
import { useTheme } from '@/hooks/useTheme';
import { Theme } from '@/theme';
import { isPlated } from '@/utils/skin';

type MenuButtonSize = 'sm' | 'md' | 'lg';

type MenuButtonProps = {
  onPress?: () => void;
  icon?: LucideIcon;
  size?: MenuButtonSize;
  color?: string;
  className?: string;
  style?: ViewStyle;
  accessibilityLabel: string;
  testID?: string;
};

const getSizeConfig = (theme: Theme) => {
  return {
    sm: {
      iconSize: theme.iconSize.sm,
      touchableSize: 'h-8 w-8',
      padding: 'p-1',
    },
    md: {
      iconSize: theme.iconSize.md,
      touchableSize: 'h-8 w-8',
      padding: 'p-1.5',
    },
    lg: {
      iconSize: theme.iconSize.lg,
      touchableSize: 'h-12 w-12',
      padding: 'p-2',
    },
  };
};

export function MenuButton({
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
  const sizeConfig = getSizeConfig(theme);
  const config = sizeConfig[size];
  if (isPlated(theme.skin) && isOverflowMenuIcon(Icon)) {
    return (
      <PlatedOverflowMenuKey
        icon={Icon}
        className={classNames('items-center justify-center', config.touchableSize, className)}
        onPress={onPress}
        style={style}
        hitSlop={12}
        accessibilityLabel={accessibilityLabel}
        testID={testID}
      />
    );
  }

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
