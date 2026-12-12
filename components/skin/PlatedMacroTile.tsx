import { Text, View } from 'react-native';

import { SkinSurface } from '@/components/skin/SkinSurface';
import { useDisplayFont } from '@/hooks/useDisplayFont';
import { useMeasuredWidth } from '@/hooks/useMeasuredWidth';
import { useTheme } from '@/hooks/useTheme';
import { blurFilter } from '@/utils/blurFilter';
import { fitFontSize, longestWord, WORD_GLYPH_RATIO } from '@/utils/fitText';
import { MACRO_TONES } from '@/utils/skin';

const DISPLAY_GLYPH_RATIO = 0.66;

type PlatedMacroTileProps = {
  macro: keyof typeof MACRO_TONES;
  label: string;
  value: string;
  detail?: string;
  centered?: boolean;
  blurred?: boolean;
};

export function PlatedMacroTile({
  macro,
  label,
  value,
  detail,
  centered = false,
  blurred = false,
}: PlatedMacroTileProps) {
  const theme = useTheme();
  const displayFont = useDisplayFont();
  const { width, fontScale, onLayout } = useMeasuredWidth();
  const tone = theme.skin.tones?.[MACRO_TONES[macro]];
  const ink = tone?.ink ?? theme.colors.text.primary;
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
      tone={MACRO_TONES[macro]}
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
          <Text
            className={`text-xs font-semibold ${align}`}
            style={{ color: tone?.inkSoft ?? theme.colors.text.secondary }}
          >
            {detail}
          </Text>
        ) : null}
      </View>
    </SkinSurface>
  );
}
