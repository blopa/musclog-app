import type { ComponentType } from 'react';

import { Sticker } from '@/components/skin/Sticker';
import { useTheme } from '@/hooks/useTheme';
import type { ToneName } from '@/utils/skin';

type IconBadgeProps = {
  icon: ComponentType<{ size: number; color: string }>;
  color: string;
  backgroundColor: string;
  size?: number;
  iconSize?: number;
  radius?: number;
  tone?: ToneName;
};

export function IconBadge({
  icon: Icon,
  color,
  backgroundColor,
  size,
  iconSize,
  radius,
  tone,
}: IconBadgeProps) {
  const theme = useTheme();
  const glyph = iconSize ?? theme.iconSize.md;

  return (
    <Sticker
      size={size ?? theme.size['8']}
      tone={tone}
      flatInk={color}
      flatStyle={{
        backgroundColor,
        borderRadius: radius ?? theme.borderRadius.full / 2,
        flexShrink: 0,
      }}
    >
      {(ink) => <Icon size={glyph} color={ink} />}
    </Sticker>
  );
}
