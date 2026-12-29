import { NavBarItemIcon, type NavBarItemProps } from 'platework/src/components/NavBarItem';
import { usePressRipple } from 'platework/src/hooks/usePressRipple';
import { MAX_CHROME_FONT_SCALE } from 'platework/src/theme/fontScale';
import { Pressable, Text, View } from 'react-native';

import { useTheme } from '@/hooks/useTheme';

export function FlatNavBarItem({
  icon,
  label,
  active,
  onPress,
  onPressIn,
  badge,
  accessibilityLabel,
}: NavBarItemProps) {
  const theme = useTheme();
  const ripple = usePressRipple('neutral', { delayed: false });

  return (
    <Pressable
      {...ripple}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      className="min-w-0 flex-1 items-center justify-center gap-1 overflow-hidden rounded-control active:opacity-70"
      onPress={onPress}
      onPressIn={onPressIn}
    >
      <View
        className={`h-8 w-14 items-center justify-center rounded-control ${active ? 'bg-bg-card' : ''}`}
      >
        <NavBarItemIcon
          icon={icon}
          active={active}
          activeColor={theme.colors.accent.primary}
          inactiveColor={theme.colors.text.tertiary}
        />
        {badge ? (
          <View
            className="absolute right-2 top-1 h-2 w-2 rounded-full bg-accent-primary"
            accessible={false}
          />
        ) : null}
      </View>
      <Text
        maxFontSizeMultiplier={MAX_CHROME_FONT_SCALE}
        numberOfLines={1}
        className={`max-w-full text-center text-xs font-medium ${active ? 'text-text-accent' : 'text-text-tertiary'}`}
      >
        {label}
      </Text>
    </Pressable>
  );
}
