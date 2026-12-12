import { Pressable, type ViewStyle } from 'react-native';

import type { GenericCardProps } from '@/components/cards/GenericCard';
import { SkinSurface } from '@/components/skin/SkinSurface';
import { usePressTravel } from '@/components/skin/usePressTravel';
import { SurfaceColorProvider } from '@/context/SurfaceColorContext';
import { useTheme } from '@/hooks/useTheme';

const LONG_PRESS_DELAY_MS = 350;

export function SkinCard({
  children,
  onPress,
  onLongPress,
  selected = false,
  variant = 'flat',
  isPressable = false,
  accessibilityRole,
  fill = false,
  containerStyle,
  decor,
}: GenericCardProps) {
  const theme = useTheme();
  const press = usePressTravel();
  const hero = variant === 'hero';
  const backgroundColor = hero
    ? theme.colors.colorfulCard.background
    : (theme.skin.tones?.dark.fill ?? theme.colors.background.card);
  const plate = variant === 'raised' ? 'md' : 'sm';
  const plateTone = hero ? 'pink' : undefined;
  const size: ViewStyle = fill ? { flex: 1 } : { width: '100%' };
  const surface = (
    <SkinSurface
      tone="dark"
      plate={hero ? 'lg' : plate}
      plateTone={selected ? 'primary' : plateTone}
      outline={hero ? 'strong' : 'regular'}
      tier="rect"
      radius={theme.borderRadius.card}
      press={isPressable ? press.progress : undefined}
      decor={hero ? decor : undefined}
      style={isPressable ? size : [size, containerStyle]}
      faceStyle={{ backgroundColor, overflow: 'hidden' }}
    >
      <SurfaceColorProvider color={backgroundColor}>{children}</SurfaceColorProvider>
    </SkinSurface>
  );

  if (isPressable) {
    return (
      <Pressable
        onPress={onPress}
        onLongPress={onLongPress}
        delayLongPress={LONG_PRESS_DELAY_MS}
        onPressIn={press.onPressIn}
        onPressOut={press.onPressOut}
        accessibilityRole={accessibilityRole}
        accessibilityState={onLongPress ? { selected } : undefined}
        style={[size, containerStyle]}
      >
        {surface}
      </Pressable>
    );
  }

  return surface;
}
