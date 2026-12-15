import { type ReactNode } from 'react';
import { Pressable, type PressableProps } from 'react-native';

import { SkinSurface } from '@/components/skin/SkinSurface';
import { usePressTravel } from '@/components/skin/usePressTravel';
import { usePlatedSkin } from '@/hooks/usePlatedSkin';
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
  | 'style'
  | 'testID'
> & {
  face: number;
  tone: ToneName;
  radius?: number;
  children: (ink: string) => ReactNode;
};

export function PlatedKey({ face, tone, radius, children, ...pressableProps }: PlatedKeyProps) {
  const { tones } = usePlatedSkin();
  const press = usePressTravel();

  return (
    <Pressable
      accessibilityRole="button"
      {...pressableProps}
      onPressIn={press.onPressIn}
      onPressOut={press.onPressOut}
    >
      <SkinSurface
        tone={tone}
        plate="sm"
        outline="regular"
        tier="rect"
        radius={radius}
        press={press.progress}
        faceStyle={{ alignItems: 'center', height: face, justifyContent: 'center', width: face }}
      >
        {children(tones[tone].ink)}
      </SkinSurface>
    </Pressable>
  );
}
