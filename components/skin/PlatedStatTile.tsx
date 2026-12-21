import type { ComponentType } from 'react';
import { Text, View } from 'react-native';

import { SkinReadout } from '@/components/skin/SkinReadout';
import { useDisplayFont } from '@/hooks/useDisplayFont';
import { useMeasuredWidth } from '@/hooks/useMeasuredWidth';
import { usePlatedSkin } from '@/hooks/usePlatedSkin';
import { useTheme } from '@/hooks/useTheme';
import { blurFilter } from '@/utils/blurFilter';
import { fitLabelFontSize, fitLineFontSize, lineHeightFor } from '@/utils/fitText';
import type { ToneName } from '@/utils/skin';

const DISPLAY_GLYPH_RATIO = 0.66;

type PlatedStatTileProps = {
  tone: ToneName;
  accent?: string;
  label: string;
  value: string;
  detail?: string;
  icon?: ComponentType<{ size: number; color: string; strokeWidth?: number }>;
  centered?: boolean;
  compact?: boolean;
  blurred?: boolean;
};

export function PlatedStatTile({
  tone,
  accent,
  label,
  value,
  detail,
  icon: Icon,
  centered = false,
  compact = false,
  blurred = false,
}: PlatedStatTileProps) {
  const theme = useTheme();
  const skin = usePlatedSkin();
  const displayFont = useDisplayFont();
  const { width, fontScale, onLayout } = useMeasuredWidth();
  const { primary: ink, secondary: mutedInk } = theme.colors.text;
  const valueMax = theme.typography.fontSize.xl;
  const labelMax = theme.typography.fontSize.xs;
  const fontSize = fitLineFontSize(value, width, {
    maxSize: valueMax,
    minSize: theme.typography.fontSize.sm,
    fontScale,
    glyphWidthRatio: DISPLAY_GLYPH_RATIO,
  });
  const labelSize = fitLabelFontSize(label, width, {
    maxSize: labelMax,
    minSize: labelMax - 2,
    fontScale,
  });
  const align = centered ? 'text-center' : '';

  return (
    <SkinReadout
      accent={accent ?? skin.tones[tone].fill}
      className="min-w-0 flex-1"
      padding={{
        paddingHorizontal: centered ? theme.spacing.padding.xs : theme.spacing.padding.sm,
        paddingVertical: compact ? theme.spacing.padding.xs : theme.spacing.padding.md,
      }}
    >
      <View onLayout={onLayout}>
        {Icon ? (
          <View className="mb-2 self-start">
            <Icon size={theme.iconSize.md} color={mutedInk} strokeWidth={2.5} />
          </View>
        ) : null}
        <Text
          className={`mb-1 font-semibold ${align}`}
          style={{ color: ink, fontSize: labelSize, lineHeight: lineHeightFor(labelMax, 4 / 3) }}
        >
          {label}
        </Text>
        <Text
          className={`tabular-nums ${align}`}
          numberOfLines={1}
          style={[
            { color: ink, fontSize, lineHeight: lineHeightFor(valueMax, 1.2) },
            displayFont,
            blurred ? blurFilter(4) : undefined,
          ]}
        >
          {value}
        </Text>
        {detail ? (
          <Text className={`text-xs font-semibold ${align}`} style={{ color: mutedInk }}>
            {detail}
          </Text>
        ) : null}
      </View>
    </SkinReadout>
  );
}
