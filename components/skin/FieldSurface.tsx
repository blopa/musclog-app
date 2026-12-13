import type { ReactNode } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';

import { SkinSurface } from '@/components/skin/SkinSurface';
import { useTheme } from '@/hooks/useTheme';
import { isPlated } from '@/utils/skin';

const FIELD_CUT_SCALE = 0.4;

type FieldSurfaceProps = {
  focused?: boolean;
  invalid?: boolean;
  tier?: 'rect' | 'slab';
  seed?: string | number;
  className?: string;
  faceClassName?: string;
  style?: StyleProp<ViewStyle>;
  faceStyle?: StyleProp<ViewStyle>;
  testID?: string;
  children?: ReactNode;
};

export function FieldSurface({
  focused = false,
  invalid = false,
  tier = 'slab',
  seed,
  className,
  faceClassName,
  style,
  faceStyle,
  testID,
  children,
}: FieldSurfaceProps) {
  const theme = useTheme();
  const { skin } = theme;
  const accent = isPlated(skin) ? skin.tones.primary.fill : theme.colors.accent.primary;

  let outlineColor: string | undefined;
  if (invalid) {
    outlineColor = theme.colors.status.error;
  } else if (focused) {
    outlineColor = accent;
  }

  return (
    <SkinSurface
      tone="dark"
      plate="none"
      outline={invalid || focused ? 'strong' : 'regular'}
      outlineColor={outlineColor}
      tier={tier}
      cutScale={FIELD_CUT_SCALE}
      seed={seed}
      radius={theme.borderRadius.control}
      className={className}
      style={style}
      faceClassName={faceClassName}
      faceStyle={faceStyle}
      testID={testID}
    >
      {children}
    </SkinSurface>
  );
}
