import { type ReactNode } from 'react';
import { Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';

import { SkinSurface } from '@/components/skin/SkinSurface';
import { usePressTravel } from '@/components/skin/usePressTravel';
import { usePlatedSkin } from '@/hooks/usePlatedSkin';
import { useTheme } from '@/hooks/useTheme';
import type { ToneName } from '@/utils/skin';

type PlatedKeyProps = Pick<
  PressableProps,
  | 'accessibilityHint'
  | 'accessibilityLabel'
  | 'accessibilityState'
  | 'className'
  | 'disabled'
  | 'hitSlop'
  | 'onPress'
  | 'testID'
> & {
  face: number;
  tone: ToneName;
  radius?: number;
  busy?: boolean;
  keepsLookWhenDisabled?: boolean;
  style?: StyleProp<ViewStyle>;
  children: (ink: string) => ReactNode;
};

export function PlatedKey({
  face,
  tone,
  radius,
  busy = false,
  keepsLookWhenDisabled = false,
  disabled,
  style,
  children,
  ...pressableProps
}: PlatedKeyProps) {
  const theme = useTheme();
  const { plateOffset, tones } = usePlatedSkin();
  const press = usePressTravel();
  const dimmed = disabled && !busy && !keepsLookWhenDisabled;
  const look = dimmed
    ? { tone: 'dark' as const, plate: 'none' as const, ink: theme.colors.text.primary30 }
    : { tone, plate: 'sm' as const, ink: tones[tone].ink };

  return (
    <Pressable
      accessibilityRole="button"
      {...pressableProps}
      accessibilityState={
        busy ? { ...pressableProps.accessibilityState, busy } : pressableProps.accessibilityState
      }
      disabled={disabled || busy}
      style={
        dimmed
          ? [
              style,
              {
                marginBottom: plateOffset.sm,
                marginRight: plateOffset.sm,
                opacity: theme.colors.opacity.strong,
              },
            ]
          : style
      }
      onPressIn={press.onPressIn}
      onPressOut={press.onPressOut}
    >
      <SkinSurface
        tone={look.tone}
        plate={look.plate}
        outline="regular"
        tier="rect"
        radius={radius}
        press={press.progress}
        faceStyle={{
          alignItems: 'center',
          height: face,
          justifyContent: 'center',
          width: face,
          ...(dimmed ? { borderStyle: 'dashed' } : null),
        }}
      >
        {children(look.ink)}
      </SkinSurface>
    </Pressable>
  );
}
