import { MAX_CHROME_FONT_SCALE } from 'platework/src/theme/fontScale';
import { useCallback, useEffect, useId, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { type LayoutChangeEvent, Platform, Pressable, Text, View } from 'react-native';

import { useChartTooltip } from '@/context/ChartTooltipContext';
import { useTheme } from '@/hooks/useTheme';
import {
  ACTIVITY_LEVEL_OPACITY,
  type ActivityHeatmapDay,
  buildActivityStrip,
} from '@/utils/activityHeatmap';

import { chartSkinStyle } from './chartConstants';

const CELL_GAP = 3;
const MAX_CELL = 18;

export type ActivityDayGridProps = {
  days: ActivityHeatmapDay[];
  endDate?: Date;
  dayCount: number;
  columns: number;
  maxValue?: number;
  describeValue: (value: number) => string;
  title: string;
  className?: string;
};

export function ActivityDayGrid({
  days,
  endDate,
  dayCount,
  columns,
  maxValue,
  describeValue,
  title,
  className,
}: ActivityDayGridProps) {
  const theme = useTheme();
  const chartSkin = chartSkinStyle(theme);
  const { i18n } = useTranslation();
  const locale = i18n.resolvedLanguage ?? i18n.language;

  const chartId = useId();
  const { registerChart, unregisterChart, notifyChartActive } = useChartTooltip();
  const [selectedIso, setSelectedIso] = useState<string | null>(null);
  const [width, setWidth] = useState(0);

  useEffect(() => {
    registerChart(chartId, () => setSelectedIso(null));

    return () => unregisterChart(chartId);
  }, [chartId, registerChart, unregisterChart]);

  const dateFormat = useMemo(
    () => new Intl.DateTimeFormat(locale, { month: 'short', day: 'numeric' }),
    [locale]
  );

  const { cells } = useMemo(
    () => buildActivityStrip({ days, endDate, dayCount, maxValue }),
    [days, endDate, dayCount, maxValue]
  );

  const handleLayout = useCallback((event: LayoutChangeEvent) => {
    setWidth(Math.round(event.nativeEvent.layout.width));
  }, []);

  const select = (iso: string) => {
    notifyChartActive(chartId);
    setSelectedIso((current) => (current === iso && Platform.OS !== 'web' ? null : iso));
  };

  const describe = (date: Date, value: number) =>
    `${dateFormat.format(date)}: ${describeValue(value)}`;

  const selected = cells.find((cell) => cell.iso === selectedIso);
  const readout = selected ? describe(selected.date, selected.value) : null;
  const fitted = Math.floor((width - CELL_GAP * (columns - 1)) / columns);
  const cell = width === 0 ? 0 : Math.min(MAX_CELL, Math.max(6, fitted));
  const rows = Math.ceil(cells.length / columns);
  const dayColumns = Array.from({ length: Math.ceil(cells.length / rows) }, (_, column) =>
    cells.slice(column * rows, (column + 1) * rows)
  );

  return (
    <View className={className}>
      <View className="mb-2 min-h-[20px] justify-center">
        <Text
          accessibilityRole="header"
          className={
            readout != null
              ? 'text-xs font-semibold tabular-nums text-text-primary'
              : 'text-base font-semibold text-text-primary'
          }
          maxFontSizeMultiplier={MAX_CHROME_FONT_SCALE}
          numberOfLines={1}
        >
          {readout ?? title}
        </Text>
      </View>

      <View className="flex-row" onLayout={handleLayout} style={{ gap: CELL_GAP }}>
        {cell > 0
          ? dayColumns.map((dayColumn) => (
              <View key={dayColumn[0].iso} style={{ gap: CELL_GAP }}>
                {dayColumn.map((day) => {
                  const isSelected = day.iso === selectedIso;

                  return (
                    <Pressable
                      key={day.iso}
                      accessibilityLabel={describe(day.date, day.value)}
                      accessibilityRole="button"
                      accessibilityState={{ selected: isSelected }}
                      onHoverIn={() => select(day.iso)}
                      onHoverOut={() =>
                        setSelectedIso((current) => (current === day.iso ? null : current))
                      }
                      onPress={() => select(day.iso)}
                      style={{
                        width: cell,
                        height: cell,
                        borderRadius: theme.borderRadius.tag,
                        backgroundColor:
                          day.level === 0
                            ? theme.colors.background.ink10
                            : (chartSkin?.palette[0] ?? theme.colors.accent.primary),
                        opacity: ACTIVITY_LEVEL_OPACITY[day.level],
                        borderWidth: isSelected ? 2 : (chartSkin?.outlineWidth ?? 0),
                        borderColor: chartSkin?.outlineColor ?? theme.colors.text.primary,
                      }}
                    />
                  );
                })}
              </View>
            ))
          : null}
      </View>
    </View>
  );
}
