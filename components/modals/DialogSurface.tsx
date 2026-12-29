import type { DecorPlacement } from 'platework/src/skin/decorTypes';
import { SkinSurface } from 'platework/src/skin/SkinSurface';
import type { ReactNode } from 'react';
import {
  type GestureResponderEvent,
  Pressable,
  type StyleProp,
  View,
  type ViewStyle,
} from 'react-native';

import { useTheme } from '@/hooks/useTheme';
import { isPlated } from '@/utils/skin';

type DialogSurfaceProps = {
  maxWidth: number;
  maxHeight?: number;
  flatClassName?: string;
  flatStyle: ViewStyle;
  swallowsPress?: boolean;
  decor?: DecorPlacement[];
  testID: string;
  children: ReactNode;
};

function stopPress(event: GestureResponderEvent) {
  event.stopPropagation();
}

export function DialogSurface({
  maxWidth,
  maxHeight,
  flatClassName = '',
  flatStyle,
  swallowsPress = false,
  decor,
  testID,
  children,
}: DialogSurfaceProps) {
  const { skin } = useTheme();

  const frame = (className: string, style: StyleProp<ViewStyle>, content: ReactNode) =>
    swallowsPress ? (
      <Pressable className={className} style={style} onPress={stopPress}>
        {content}
      </Pressable>
    ) : (
      <View className={className} style={style}>
        {content}
      </View>
    );

  if (!isPlated(skin)) {
    return frame(
      `w-full overflow-hidden border border-border-dark ${flatClassName}`,
      [{ maxWidth, maxHeight }, flatStyle],
      children
    );
  }

  return frame(
    'w-full',
    { maxWidth, maxHeight },
    <SkinSurface
      tone="dark"
      tier="slab"
      plate="lg"
      outline="strong"
      cutScale={0.75}
      decor={decor}
      style={{ maxHeight }}
      faceStyle={{
        padding: (skin.cut.chamfer + skin.cut.jitter) * 0.75,
        maxHeight: maxHeight === undefined ? undefined : maxHeight - skin.plateOffset.lg,
      }}
      testID={testID}
    >
      {children}
    </SkinSurface>
  );
}
