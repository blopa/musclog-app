import { resolveCardSurface } from 'platework/src/components/cardSurface';
import type { GenericCardProps } from 'platework/src/components/GenericCard';
import { SurfaceColorProvider } from 'platework/src/context/SurfaceColorContext';
import { useTheme } from 'platework/src/hooks/useTheme';
import { Pressable, View, type ViewStyle } from 'react-native';

const LONG_PRESS_DELAY_MS = 350;

export function FlatGenericCard({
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
  className,
  style,
}: GenericCardProps) {
  const theme = useTheme();
  const surface = resolveCardSurface(variant, theme);

  const cardStyle: ViewStyle = {
    ...(fill ? { flex: 1 } : { width: '100%' }),
    overflow: 'hidden',
    borderRadius: surface.borderRadius,
    backgroundColor: surface.backgroundColor,
    borderColor: selected ? theme.colors.accent.primary : surface.borderColor,
    borderWidth: surface.borderWidth,
  };

  const content = (
    <SurfaceColorProvider color={surface.backgroundColor}>{children}</SurfaceColorProvider>
  );
  const resolvedStyle = style ? [cardStyle, containerStyle, style] : [cardStyle, containerStyle];

  if (isPressable) {
    return (
      <Pressable
        onPress={onPress}
        onLongPress={onLongPress}
        delayLongPress={LONG_PRESS_DELAY_MS}
        accessibilityRole={accessibilityRole}
        accessibilityLabel={accessibilityLabel}
        accessibilityState={onLongPress ? { selected } : undefined}
        className={className ? `active:opacity-85 ${className}` : 'active:opacity-85'}
        style={resolvedStyle}
      >
        {content}
      </Pressable>
    );
  }

  return (
    <View className={className} style={resolvedStyle}>
      {content}
    </View>
  );
}
