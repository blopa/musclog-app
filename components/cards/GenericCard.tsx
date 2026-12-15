import { ReactNode } from 'react';
import { Pressable, StyleProp, View, ViewStyle } from 'react-native';

import type { DecorPlacement } from '@/components/skin/decorTypes';
import { SurfaceColorProvider } from '@/context/SurfaceColorContext';
import { useTheme } from '@/hooks/useTheme';
import { isPlated, type ToneName } from '@/utils/skin';

import { CardVariant, resolveCardSurface } from './cardSurface';
import { SkinCard } from './SkinCard';

export type { CardVariant };

const LONG_PRESS_DELAY_MS = 350;

export type GenericCardProps = {
  children: ReactNode;
  onPress?: () => void;
  onLongPress?: () => void;
  selected?: boolean;
  variant?: CardVariant;
  isPressable?: boolean;
  accessibilityRole?: 'button';
  fill?: boolean;
  containerStyle?: StyleProp<ViewStyle>;
  decor?: DecorPlacement[];
  tone?: ToneName;
};

function FlatCard({
  children,
  onPress,
  onLongPress,
  selected = false,
  variant = 'flat',
  isPressable = false,
  accessibilityRole,
  fill = false,
  containerStyle,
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

  if (isPressable) {
    return (
      <Pressable
        onPress={onPress}
        onLongPress={onLongPress}
        delayLongPress={LONG_PRESS_DELAY_MS}
        accessibilityRole={accessibilityRole}
        accessibilityState={onLongPress ? { selected } : undefined}
        style={({ pressed }) => [cardStyle, containerStyle, pressed ? { opacity: 0.85 } : null]}
      >
        {content}
      </Pressable>
    );
  }

  return <View style={[cardStyle, containerStyle]}>{content}</View>;
}

export function GenericCard(props: GenericCardProps) {
  const { skin } = useTheme();

  return isPlated(skin) ? <SkinCard {...props} /> : <FlatCard {...props} />;
}
