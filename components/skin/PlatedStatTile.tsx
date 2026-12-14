import type { ComponentType } from 'react';
import { Text, View } from 'react-native';

import { SkinSurface } from '@/components/skin/SkinSurface';
import { Sticker } from '@/components/skin/Sticker';
import { useDisplayFont } from '@/hooks/useDisplayFont';
import { useMeasuredWidth } from '@/hooks/useMeasuredWidth';
import { usePlatedSkin } from '@/hooks/usePlatedSkin';
import { useTheme } from '@/hooks/useTheme';
import { blurFilter } from '@/utils/blurFilter';
import { fitFontSize, longestWord, WORD_GLYPH_RATIO } from '@/utils/fitText';
import type { ToneName } from '@/utils/skin';

const DISPLAY_GLYPH_RATIO = 0.66;

type PlatedStatTileProps = {
  tone: ToneName;
  label: string;
  value: string;
  detail?: string;
  icon?: ComponentType<{ size: number; color: string; strokeWidth?: number }>;
  centered?: boolean;
  blurred?: boolean;
};

export function PlatedStatTile({
  tone,
  label,
  value,
  detail,
  icon: Icon,
  centered = false,
  blurred = false,
}: PlatedStatTileProps) {
  const theme = useTheme();
  const skin = usePlatedSkin();
  const displayFont = useDisplayFont();
  const { width, fontScale, onLayout } = useMeasuredWidth();
  const palette = skin.tones[tone];
  const ink = palette.ink;
  const room = width === null ? null : width / fontScale;
  const maxSize = theme.typography.fontSize.xl;
  const fontSize = room === null ? maxSize : fitFontSize(value, room, maxSize, DISPLAY_GLYPH_RATIO);
  const maxLabelSize = theme.typography.fontSize.xs;
  const labelSize =
    room === null
      ? maxLabelSize
      : fitFontSize(longestWord(label), room, maxLabelSize, WORD_GLYPH_RATIO);
  const align = centered ? 'text-center' : '';

  return (
    <SkinSurface
      tone={tone}
      plate="sm"
      outline="regular"
      tier="rect"
      radius={theme.borderRadius.control}
      style={{ flex: 1 }}
      faceStyle={{
        paddingHorizontal: centered ? theme.spacing.padding.xs : theme.spacing.padding.sm,
        paddingVertical: theme.spacing.padding.md,
      }}
    >
      <View onLayout={onLayout}>
        {Icon ? (
          <View className="mb-2 self-start">
            <Sticker size={theme.size['8']} tone="paper" tilt={-4}>
              {(stickerInk) => (
                <Icon size={theme.iconSize.md} color={stickerInk} strokeWidth={2.5} />
              )}
            </Sticker>
          </View>
        ) : null}
        <Text className={`mb-1 font-semibold ${align}`} style={{ color: ink, fontSize: labelSize }}>
          {label}
        </Text>
        <Text
          className={`tabular-nums ${align}`}
          numberOfLines={1}
          style={[{ color: ink, fontSize }, displayFont, blurred ? blurFilter(4) : undefined]}
        >
          {value}
        </Text>
        {detail ? (
          <Text className={`text-xs font-semibold ${align}`} style={{ color: palette.inkSoft }}>
            {detail}
          </Text>
        ) : null}
      </View>
    </SkinSurface>
  );
}
