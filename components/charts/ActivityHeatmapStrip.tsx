import type { LucideIcon } from 'lucide-react-native';
import { FlexRules } from 'platework/src/skin/FlexRules';
import { SkinReadout } from 'platework/src/skin/SkinReadout';
import { MAX_CHROME_FONT_SCALE } from 'platework/src/theme/fontScale';
import { isPlated } from 'platework/src/theme/skin';
import { mixHex } from 'platework/theme/color';
import { type ReactNode, useCallback, useEffect, useId, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform, Pressable, Text, View } from 'react-native';

import { useChartTooltip } from '@/context/ChartTooltipContext';
import { useTheme } from '@/hooks/useTheme';
import {
  ACTIVITY_LEVEL_OPACITY,
  type ActivityHeatmapDay,
  type ActivityHeatmapLevel,
  buildActivityStrip,
} from '@/utils/activityHeatmap';

const CELL_HEIGHT = 20;
const CELL_GAP = 2;
const LABEL_ICON_WIDTH = 16;
const TRAILING_MIN_WIDTH = 28;
const LEVELS = [0, 1, 2, 3, 4] as const;

export type ActivityStripRow = {
  key: string;
  label: string;
  icon: LucideIcon;
  days: ActivityHeatmapDay[];
  maxValue?: number;
  describeValue: (value: number) => string;
  trailing?: { text: string; accessibilityLabel: string };
};

export type ActivityHeatmapStripProps = {
  rows: ActivityStripRow[];
  endDate?: Date;
  dayCount: number;
  title: string;
  titleNode?: ReactNode;
  sideAccessory?: ReactNode;
  className?: string;
};

export function ActivityHeatmapStrip({
  rows,
  endDate,
  dayCount,
  title,
  titleNode,
  sideAccessory,
  className,
}: ActivityHeatmapStripProps) {
  const theme = useTheme();
  const skin = isPlated(theme.skin) ? theme.skin : undefined;
  const activityColor = skin?.tones.primary.fill ?? theme.colors.accent.primary;
  const emptyColor = theme.colors.background.cardElevated;
  const levels = skin
    ? LEVELS.map((level) => {
        const fill =
          level === 0
            ? emptyColor
            : mixHex(emptyColor, activityColor, ACTIVITY_LEVEL_OPACITY[level]);
        return { fill, shadow: mixHex(fill, theme.colors.background.primary, 0.55) };
      })
    : undefined;
  const { i18n } = useTranslation();
  const locale = i18n.resolvedLanguage ?? i18n.language;

  const chartId = useId();
  const { registerChart, unregisterChart, notifyChartActive } = useChartTooltip();
  const [selected, setSelected] = useState<{ rowKey: string; iso: string } | null>(null);

  useEffect(() => {
    registerChart(chartId, () => setSelected(null));

    return () => unregisterChart(chartId);
  }, [chartId, registerChart, unregisterChart]);

  const dateFormat = useMemo(
    () => new Intl.DateTimeFormat(locale, { weekday: 'short', month: 'short', day: 'numeric' }),
    [locale]
  );

  const models = useMemo(
    () =>
      rows.map((row) => ({
        row,
        ...buildActivityStrip({ days: row.days, endDate, dayCount, maxValue: row.maxValue }),
      })),
    [rows, endDate, dayCount]
  );

  const select = useCallback(
    (rowKey: string, iso: string) => {
      notifyChartActive(chartId);
      setSelected((current) =>
        current?.rowKey === rowKey && current.iso === iso && Platform.OS !== 'web'
          ? null
          : { rowKey, iso }
      );
    },
    [chartId, notifyChartActive]
  );

  const describe = (date: Date, value: number, describeValue: (value: number) => string) =>
    `${dateFormat.format(date)}: ${describeValue(value)}`;

  let readout: string | null = null;
  for (const { row, cells } of models) {
    const cell = selected?.rowKey === row.key ? cells.find((c) => c.iso === selected.iso) : null;
    if (cell) {
      readout = describe(cell.date, cell.value, row.describeValue);
    }
  }

  const heading =
    readout == null && titleNode ? (
      titleNode
    ) : (
      <Text
        accessibilityRole="header"
        className={
          readout != null
            ? 'text-xs font-medium tabular-nums text-text-primary'
            : 'text-xs font-medium text-text-tertiary'
        }
        maxFontSizeMultiplier={MAX_CHROME_FONT_SCALE}
        numberOfLines={1}
      >
        {readout ?? title}
      </Text>
    );

  const lanes = (
    <View style={{ gap: skin ? 8 : 6 }}>
      {models.map(({ row, cells }) => {
        const Icon = row.icon;
        const strip = (
          <View className="min-w-0 flex-1 flex-row" style={{ gap: skin ? 1.5 : CELL_GAP }}>
            {cells.map((cell) => {
              const isSelected = selected?.rowKey === row.key && selected.iso === cell.iso;
              const level: ActivityHeatmapLevel = cell.level;
              const plate = levels?.[level];

              return (
                <Pressable
                  key={cell.iso}
                  accessibilityLabel={describe(cell.date, cell.value, row.describeValue)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: isSelected }}
                  hitSlop={{ top: 6, bottom: 6 }}
                  onHoverIn={() => select(row.key, cell.iso)}
                  onHoverOut={() =>
                    setSelected((current) =>
                      current?.rowKey === row.key && current.iso === cell.iso ? null : current
                    )
                  }
                  onPress={() => select(row.key, cell.iso)}
                  style={
                    skin && plate
                      ? {
                          flex: 1,
                          minWidth: 0,
                          height: CELL_HEIGHT,
                          borderRadius: 2,
                          backgroundColor: isSelected ? skin.tones.yellow.fill : plate.fill,
                          borderWidth: 1,
                          borderBottomWidth: isSelected ? 1 : 3,
                          borderColor: isSelected
                            ? skin.tones.yellow.outline
                            : theme.colors.background.primary,
                          borderBottomColor: isSelected ? skin.tones.yellow.outline : plate.shadow,
                        }
                      : {
                          flex: 1,
                          height: CELL_HEIGHT,
                          borderRadius: theme.borderRadius.tag,
                          backgroundColor:
                            level === 0 ? theme.colors.background.ink10 : activityColor,
                          opacity: ACTIVITY_LEVEL_OPACITY[level],
                          borderWidth: isSelected ? 2 : 0,
                          borderColor: theme.colors.text.primary,
                        }
                  }
                />
              );
            })}
          </View>
        );

        const lane = (
          <View key={row.key} className="flex-row items-center" style={{ gap: 8 }}>
            <View accessibilityLabel={row.label} accessible style={{ width: LABEL_ICON_WIDTH }}>
              <Icon size={LABEL_ICON_WIDTH} color={theme.colors.text.tertiary} />
            </View>
            {skin ? (
              <SkinReadout className="min-w-0 flex-1 flex-row p-1">{strip}</SkinReadout>
            ) : (
              strip
            )}
            {row.trailing ? (
              <View
                accessibilityLabel={row.trailing.accessibilityLabel}
                accessible
                className="items-end"
                style={{ minWidth: TRAILING_MIN_WIDTH }}
              >
                <Text
                  className="text-xs font-semibold tabular-nums text-text-secondary"
                  maxFontSizeMultiplier={MAX_CHROME_FONT_SCALE}
                  numberOfLines={1}
                >
                  {row.trailing.text}
                </Text>
              </View>
            ) : null}
          </View>
        );

        return skin ? (
          <FlexRules key={row.key} mode="strict">
            {lane}
          </FlexRules>
        ) : (
          lane
        );
      })}
    </View>
  );

  return (
    <View className={className}>
      <View className="mb-2 min-h-[16px] justify-center">{heading}</View>

      {sideAccessory ? (
        <View className="flex-row items-center" style={{ gap: 8 }}>
          <View className="min-w-0 flex-1">{lanes}</View>
          {sideAccessory}
        </View>
      ) : (
        lanes
      )}
    </View>
  );
}
