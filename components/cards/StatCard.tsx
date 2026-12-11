import { Plus, TrendingUp } from 'lucide-react-native';
import { ComponentType, ReactNode } from 'react';
import { Text, View } from 'react-native';

import { useMeasuredWidth } from '@/hooks/useMeasuredWidth';
import { useTheme } from '@/hooks/useTheme';
import { fitLabelFontSize, insetWidth, WORD_GLYPH_RATIO } from '@/utils/fitText';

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
}: StatCardProps) {
  const theme = useTheme();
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

  return (
    <GenericCard
      variant="flat"
      fill
      isPressable={action !== undefined}
      onPress={action?.onPress}
      accessibilityRole={action ? 'button' : undefined}
    >
      <View style={{ padding: cardPadding }} onLayout={onLayout}>
        <View className="mb-2 flex-row items-start justify-between">
          <Text className="text-sm text-text-secondary">{title}</Text>
          <Icon size={theme.iconSize.sm} color={iconColor} />
        </View>
        <View className="mb-1 flex-row items-baseline" style={{ gap: UNIT_GAP }}>
          <Text
            className="font-bold tabular-nums text-text-primary"
            style={{ fontSize: valueSize }}
            numberOfLines={1}
          >
            {value}
          </Text>
          {unit ? <Text className="text-sm text-text-secondary">{unit}</Text> : null}
        </View>
        {change ? (
          <View className="flex-row items-center gap-1">
            <TrendingUp size={theme.iconSize.xs} color={changeColor} />
            <Text className="text-xs font-medium" style={{ color: changeColor }}>
              {change}
            </Text>
          </View>
        ) : null}
        {action ? (
          <View className="mt-1 flex-row items-center gap-1">
            <Plus size={theme.iconSize.sm} color={theme.colors.accent.primary} />
            <Text
              className="shrink text-sm font-semibold"
              style={{ color: theme.colors.accent.primary }}
            >
              {action.label}
            </Text>
          </View>
        ) : null}
      </View>
    </GenericCard>
  );
}
