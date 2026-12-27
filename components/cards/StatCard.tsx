import { Plus, TrendingUp } from 'lucide-react-native';
import { ComponentType } from 'react';
import { Text, View } from 'react-native';

import { Sticker } from '@/components/skin/Sticker';
import { SkeletonLoader } from '@/components/theme/SkeletonLoader';
import { useDisplayFont } from '@/hooks/useDisplayFont';
import { useMeasuredWidth } from '@/hooks/useMeasuredWidth';
import { useTheme } from '@/hooks/useTheme';
import { fitLabelFontSize, insetWidth, WORD_GLYPH_RATIO } from '@/utils/fitText';
import { isPlated, type ToneName } from '@/utils/skin';

import { GenericCard } from './GenericCard';

const VALUE_MAX_SIZE = 20;
const VALUE_MIN_SIZE = 14;
const UNIT_GAP = 4;
const HEADER_HEIGHT = 24;
const VALUE_LINE_HEIGHT = 28;
const CORNER_GAP = 4;

type StatCardProps = {
  title: string;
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
  const cardPadding = theme.spacing.padding['2half'];
  const { width: cardWidth, fontScale, onLayout } = useMeasuredWidth();
  const unitGlyphWidth = theme.typography.fontSize.xs * WORD_GLYPH_RATIO;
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

  const fitTitle = (cornerRoom: number) =>
    fitLabelFontSize(title, contentWidth === null ? null : contentWidth - cornerRoom, {
      maxSize: theme.typography.fontSize.xs,
      minSize: theme.typography.fontSize.xxs,
      fontScale,
      glyphWidthRatio: WORD_GLYPH_RATIO,
    });
  const iconRoom = theme.iconSize.xs + CORNER_GAP;
  const showsIcon = action === undefined && fitTitle(iconRoom) === theme.typography.fontSize.xs;
  const actionRoom = action ? HEADER_HEIGHT + CORNER_GAP : 0;
  const titleSize = fitTitle(showsIcon ? iconRoom : actionRoom);

  const palette = tone && isPlated(theme.skin) ? theme.skin.tones[tone] : null;

  const renderCorner = () => {
    if (!action) {
      return showsIcon ? <Icon size={theme.iconSize.xs} color={palette?.ink ?? iconColor} /> : null;
    }

    return palette ? (
      <Sticker size={HEADER_HEIGHT} tone="paper" tilt={-4}>
        {(ink) => <Plus size={theme.iconSize.sm} color={ink} />}
      </Sticker>
    ) : (
      <Plus size={theme.iconSize.sm} color={theme.colors.accent.primary} />
    );
  };

  return (
    <GenericCard
      variant="flat"
      tone={tone}
      fill
      isPressable={action !== undefined}
      onPress={action?.onPress}
      accessibilityRole={action ? 'button' : undefined}
      accessibilityLabel={
        action ? `${title}: ${[value, unit].filter(Boolean).join(' ')}. ${action.label}` : undefined
      }
    >
      <View style={{ padding: cardPadding }} onLayout={onLayout}>
        <View
          className="flex-row items-center justify-between gap-1"
          style={{ minHeight: HEADER_HEIGHT }}
        >
          <Text
            className="min-w-0 flex-1 text-xs text-text-secondary"
            style={[
              { fontSize: titleSize },
              palette ? { color: palette.ink, fontWeight: '600' } : undefined,
            ]}
          >
            {title}
          </Text>
          {renderCorner()}
        </View>
        <View className="flex-row items-baseline" style={{ gap: UNIT_GAP }}>
          <Text
            className="pr-1 font-bold tabular-nums text-text-primary"
            style={[
              { fontSize: valueSize, lineHeight: VALUE_LINE_HEIGHT },
              palette ? [{ color: palette.ink }, displayFont] : undefined,
            ]}
            numberOfLines={1}
          >
            {value}
          </Text>
          {unit ? (
            <Text
              className="text-xs text-text-secondary"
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
      </View>
    </GenericCard>
  );
}

export function StatCardSkeleton() {
  const theme = useTheme();

  return (
    <GenericCard variant="flat" fill>
      <View style={{ padding: theme.spacing.padding['2half'] }}>
        <View className="justify-center" style={{ height: HEADER_HEIGHT }}>
          <SkeletonLoader width="60%" height={12} borderRadius={theme.borderRadius.xs} />
        </View>
        <View className="justify-center" style={{ height: VALUE_LINE_HEIGHT }}>
          <SkeletonLoader width="80%" height={20} borderRadius={theme.borderRadius.xs} />
        </View>
      </View>
    </GenericCard>
  );
}
