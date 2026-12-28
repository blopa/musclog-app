import { Pressable, StyleSheet, type ViewStyle } from 'react-native';

import type { GenericCardProps } from '@/components/cards/GenericCard';
import { FlexRules } from '@/components/skin/FlexRules';
import { SkinSurface } from '@/components/skin/SkinSurface';
import { usePressTravel } from '@/components/skin/usePressTravel';
import { SurfaceColorProvider } from '@/context/SurfaceColorContext';
import { useTheme } from '@/hooks/useTheme';
import { isPlated } from '@/utils/skin';
import { splitSkinStyle } from '@/utils/skinBox';

const LONG_PRESS_DELAY_MS = 350;

export function SkinCard({
  children,
  onPress,
  onLongPress,
  selected = false,
  variant = 'flat',
  isPressable = false,
  accessibilityRole,
  accessibilityLabel,
  fill = false,
  containerStyle,
  decor,
  tone,
}: GenericCardProps) {
  const theme = useTheme();
  const press = usePressTravel();
  const hero = variant === 'hero';
  const plainBackground = isPlated(theme.skin)
    ? theme.skin.tones.dark.fill
    : theme.colors.background.card;
  const tonedBackground =
    tone && isPlated(theme.skin) ? theme.skin.tones[tone].fill : plainBackground;
  const backgroundColor = hero ? theme.colors.colorfulCard.background : tonedBackground;
  const plate = variant === 'raised' ? 'md' : 'sm';
  const plateTone = hero ? 'pink' : undefined;
  const size: ViewStyle = fill ? { flex: 1 } : { width: '100%' };
  const styles = splitSkinStyle(StyleSheet.flatten(containerStyle) as ViewStyle | undefined);
  const surface = (
    <SkinSurface
      tone={tone ?? 'dark'}
      plate={hero ? 'lg' : plate}
      plateTone={selected ? 'primary' : plateTone}
      outline={hero ? 'strong' : 'regular'}
      tier="rect"
      radius={theme.borderRadius.card}
      press={isPressable ? press.progress : undefined}
      decor={hero ? decor : undefined}
      style={isPressable ? size : [size, styles.outer]}
      faceStyle={[{ backgroundColor, overflow: 'hidden' }, styles.inner]}
    >
      <SurfaceColorProvider color={backgroundColor}>{children}</SurfaceColorProvider>
    </SkinSurface>
  );

  if (isPressable) {
    return (
      <FlexRules mode="strict">
        <Pressable
          onPress={onPress}
          onLongPress={onLongPress}
          delayLongPress={LONG_PRESS_DELAY_MS}
          onPressIn={press.onPressIn}
          onPressOut={press.onPressOut}
          accessibilityRole={accessibilityRole}
          accessibilityLabel={accessibilityLabel}
          accessibilityState={onLongPress ? { selected } : undefined}
          style={[size, styles.outer]}
        >
          {surface}
        </Pressable>
      </FlexRules>
    );
  }

  return surface;
}
