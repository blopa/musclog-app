import type { ComponentType } from 'react';
import { Pressable, type StyleProp, Text, type TextStyle, View } from 'react-native';

import { SkinSurface } from '@/components/skin/SkinSurface';
import { usePressTravel } from '@/components/skin/usePressTravel';
import { useDisplayFont } from '@/hooks/useDisplayFont';
import { useMeasuredWidth } from '@/hooks/useMeasuredWidth';
import { usePlatedSkin } from '@/hooks/usePlatedSkin';
import { useTheme } from '@/hooks/useTheme';
import { fitLabelFontSize, fitLineFontSize, lineHeightFor } from '@/utils/fitText';
import type { ToneName } from '@/utils/skin';

const DISPLAY_GLYPH_RATIO = 0.66;

type PlatedStatTileProps = {
  tone: ToneName;
  label: string;
  value: string;
  unit?: string;
  detail?: string;
  icon?: ComponentType<{ size: number; color: string; strokeWidth?: number }>;
  centered?: boolean;
  compact?: boolean;
  blurStyle?: StyleProp<TextStyle>;
  onPress?: () => void;
  accessibilityLabel?: string;
  testID?: string;
};

export function PlatedStatTile({
  tone,
  label,
  value,
  unit,
  detail,
  icon: Icon,
  centered = false,
  compact = false,
  blurStyle,
  onPress,
  accessibilityLabel,
  testID,
}: PlatedStatTileProps) {
  const theme = useTheme();
  const skin = usePlatedSkin();
  const displayFont = useDisplayFont();
  const { width, fontScale, onLayout } = useMeasuredWidth();
  const press = usePressTravel();
  const band = skin.tones[tone];
  const { ink, inkSoft: mutedInk } = skin.tones.dark;
  const valueMax = theme.typography.fontSize.xl;
  const labelMax = theme.typography.fontSize.xs;
  const figure = unit ? `${value} ${unit}` : value;
  const fontSize = fitLineFontSize(figure, width, {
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
  const paddingHorizontal = centered ? theme.spacing.padding.xs : theme.spacing.padding.sm;

  const tile = (
    <SkinSurface
      tone="dark"
      plate={onPress ? 'sm' : 'none'}
      press={onPress ? press.progress : undefined}
      outline="regular"
      tier="rect"
      radius={theme.borderRadius.tag}
      faceRules="strict"
      className="min-w-0 flex-1"
      faceStyle={{ overflow: 'hidden' }}
      testID={testID}
    >
      <View
        className="flex-row items-center justify-center gap-1"
        style={{
          backgroundColor: band.fill,
          borderBottomColor: skin.tones.dark.outline,
          borderBottomWidth: skin.outline.regular,
          paddingHorizontal,
          paddingVertical: theme.spacing.padding.xs,
        }}
      >
        {Icon ? <Icon size={theme.iconSize.sm} color={band.ink} strokeWidth={2.5} /> : null}
        <Text
          className={`min-w-0 shrink font-semibold ${align}`}
          style={{
            color: band.ink,
            fontSize: labelSize,
            lineHeight: lineHeightFor(labelMax, 4 / 3),
          }}
        >
          {label}
        </Text>
      </View>
      <View
        className="grow justify-end"
        style={{
          paddingHorizontal,
          paddingVertical: compact ? theme.spacing.padding.xs : theme.spacing.padding.sm,
        }}
      >
        <View onLayout={onLayout}>
          <Text
            className={`tabular-nums ${align}`}
            numberOfLines={1}
            style={[
              { color: ink, fontSize, lineHeight: lineHeightFor(valueMax, 1.2) },
              displayFont,
              blurStyle,
            ]}
          >
            {value}
            {unit ? (
              <Text style={{ fontSize: theme.typography.fontSize.xs }}>{` ${unit}`}</Text>
            ) : null}
          </Text>
          {detail ? (
            <Text className={`text-xs font-semibold ${align}`} style={{ color: mutedInk }}>
              {detail}
            </Text>
          ) : null}
        </View>
      </View>
    </SkinSurface>
  );

  if (!onPress) {
    return tile;
  }

  return (
    <Pressable
      accessibilityLabel={accessibilityLabel}
      accessibilityRole="button"
      className="flex-1 flex-row"
      onPress={onPress}
      onPressIn={press.onPressIn}
      onPressOut={press.onPressOut}
    >
      {tile}
    </Pressable>
  );
}
