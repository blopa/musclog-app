import { Plus, TrendingUp } from 'lucide-react-native';
import { ComponentType, ReactNode } from 'react';
import { Text, View } from 'react-native';

import { Sticker } from '@/components/skin/Sticker';
import { useDisplayFont } from '@/hooks/useDisplayFont';
import { useMeasuredWidth } from '@/hooks/useMeasuredWidth';
import { useTheme } from '@/hooks/useTheme';
import { fitLabelFontSize, insetWidth, WORD_GLYPH_RATIO } from '@/utils/fitText';
import { isPlated, type ToneName } from '@/utils/skin';

import { GenericCard } from './GenericCard';

const VALUE_MAX_SIZE = 24;
const VALUE_MIN_SIZE = 14;
const UNIT_GAP = 4;

type StatCardProps = {
  title: string | ReactNode;
  value: string;
  unit?: string;
  change?: string;
  changeType?: 'positive' | 'warning' | 'negative';
  icon: ComponentType<{ size: number; color: string }>;
  iconColor: string;
  action?: { label: string; onPress: () => void };
  tone?: ToneName;
};

export function StatCard({
  title,
  value,
  unit,
  change,
  changeType,
  icon: Icon,
  iconColor,
  action,
  tone,
}: StatCardProps) {
  const theme = useTheme();
  const displayFont = useDisplayFont();
  const cardPadding = theme.spacing.padding.base;
  const { width: cardWidth, fontScale, onLayout } = useMeasuredWidth();
  const unitGlyphWidth = theme.typography.fontSize.sm * WORD_GLYPH_RATIO;
  const unitRoom = unit ? (unit.length * unitGlyphWidth + UNIT_GAP) * Math.max(1, fontScale) : 0;
  const contentWidth = insetWidth(cardWidth, cardPadding);
  const valueSize = fitLabelFontSize(
    value,
    contentWidth === null ? null : contentWidth - unitRoom,
    { maxSize: VALUE_MAX_SIZE, minSize: VALUE_MIN_SIZE, fontScale }
  );
  const getChangeColor = () => {
    if (changeType === 'positive') {
      return theme.colors.accent.primary;
    }

    if (changeType === 'negative') {
      return theme.colors.status.error;
    }

    return theme.colors.status.warning;
  };

  const changeColor = getChangeColor();

  const palette = tone && isPlated(theme.skin) ? theme.skin.tones[tone] : null;

  return (
    <GenericCard
      variant="flat"
      tone={tone}
      fill
      isPressable={action !== undefined}
      onPress={action?.onPress}
      accessibilityRole={action ? 'button' : undefined}
    >
      <View style={{ padding: cardPadding }} onLayout={onLayout}>
        <View className="mb-2 flex-row items-start justify-between">
          <Text
            className="min-w-0 flex-1 text-sm text-text-secondary"
            style={palette ? { color: palette.ink, fontWeight: '600' } : undefined}
          >
            {title}
          </Text>
          {palette ? (
            <Sticker size={theme.size['8']} tone="paper" tilt={-4}>
              {(ink) => <Icon size={theme.iconSize.sm} color={ink} />}
            </Sticker>
          ) : (
            <Icon size={theme.iconSize.sm} color={iconColor} />
          )}
        </View>
        <View className="mb-1 flex-row items-baseline" style={{ gap: UNIT_GAP }}>
          <Text
            className="pr-1 font-bold tabular-nums text-text-primary"
            style={[
              { fontSize: valueSize },
              palette ? [{ color: palette.ink }, displayFont] : undefined,
            ]}
            numberOfLines={1}
          >
            {value}
          </Text>
          {unit ? (
            <Text
              className="text-sm text-text-secondary"
              style={palette ? { color: palette.inkSoft } : undefined}
            >
              {unit}
            </Text>
          ) : null}
        </View>
        {change ? (
          <View className="flex-row items-center gap-1">
            <TrendingUp size={theme.iconSize.xs} color={palette?.ink ?? changeColor} />
            <Text className="text-xs font-medium" style={{ color: palette?.ink ?? changeColor }}>
              {change}
            </Text>
          </View>
        ) : null}
        {action ? (
          <View className="mt-1 flex-row items-center gap-1">
            <Plus size={theme.iconSize.sm} color={palette?.ink ?? theme.colors.accent.primary} />
            <Text
              className="shrink text-sm font-semibold"
              style={{ color: palette?.ink ?? theme.colors.accent.primary }}
            >
              {action.label}
            </Text>
          </View>
        ) : null}
      </View>
    </GenericCard>
  );
}
