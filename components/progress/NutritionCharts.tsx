import { ChipScroller } from 'platework/src/components/ChipScroller';
import { SkinPressable } from 'platework/src/skin/SkinBox';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { BarChart } from '@/components/charts/BarChart';
import { BarLineChart } from '@/components/charts/BarLineChart';
import { StackedBarChart } from '@/components/charts/StackedBarChart';
import { StackedBarLineChart } from '@/components/charts/StackedBarLineChart';
import {
  CALORIES_FOR_CARBS,
  CALORIES_FOR_FAT,
  CALORIES_FOR_FIBER,
  CALORIES_FOR_PROTEIN,
} from '@/constants/nutrition';
import { DailyNutrition, MetricPoint } from '@/database/services/ProgressService';
import { useChartSummary } from '@/hooks/useChartSummary';
import { useEnergyUnit } from '@/hooks/useEnergyUnit';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useTheme } from '@/hooks/useTheme';
import { formatUtcNormalizedDayIntl } from '@/utils/calendarDate';
import { digestibleCarbs } from '@/utils/carbsConvention';
import { getPaddedAxisTicks, getXAxisLabels, getZeroBasedAxisTicks } from '@/utils/chartUtils';

import { ProgressChartSection } from './ProgressChartSection';

interface NutritionChartsProps {
  nutritionHistory: DailyNutrition[];
  weightHistory: MetricPoint[];
  units: string;
}

type NutritionView = 'calories' | 'macros' | 'combined' | 'macrosCombined';

export function NutritionCharts({ nutritionHistory, weightHistory, units }: NutritionChartsProps) {
  const { t, i18n } = useTranslation();
  const { describeSeries } = useChartSummary();
  const theme = useTheme();
  const { formatDecimal, formatInteger } = useFormatAppNumber();

  const { toDisplay, unitLabel } = useEnergyUnit();
  const formatAxisTick = useCallback(
    (value: number) =>
      value >= 1000 ? `${formatDecimal(value / 1000, 2)}k` : formatInteger(value),
    [formatDecimal, formatInteger]
  );
  const [view, setView] = useState<NutritionView>('calories');
  const [isTransitioning, setIsTransitioning] = useState(false);
  const frameRef = useRef<number | null>(null);

  useEffect(() => {
    if (!isTransitioning) {
      return;
    }

    frameRef.current = requestAnimationFrame(() => {
      frameRef.current = requestAnimationFrame(() => {
        setIsTransitioning(false);
        frameRef.current = null;
      });
    });

    return () => {
      if (frameRef.current === null) {
        return;
      }

      cancelAnimationFrame(frameRef.current);
      frameRef.current = null;
    };
  }, [view, isTransitioning]);

  const handleViewChange = (newView: NutritionView) => {
    if (isTransitioning || newView === view) {
      return;
    }

    setIsTransitioning(true);
    setView(newView);
  };

  const combinedData = useMemo(() => {
    return nutritionHistory.map((n) => {
      const closestWeight = weightHistory.reduce(
        (prev, curr) => (Math.abs(curr.date - n.date) < Math.abs(prev.date - n.date) ? curr : prev),
        weightHistory[0]
      );

      return {
        x: n.date,
        calories: n.calories,
        weight: closestWeight?.value || 0,
        protein: n.protein,
        carbs: n.carbs,
        fat: n.fat,
        fiber: n.fiber,
      };
    });
  }, [nutritionHistory, weightHistory]);

  const xAxisLabels = useMemo(
    () =>
      getXAxisLabels(
        nutritionHistory.map((d) => ({ x: d.date })),
        (x) => formatUtcNormalizedDayIntl(x, i18n.language)
      ),
    [nutritionHistory, i18n.language]
  );

  const macroColors = useMemo(
    () =>
      [
        theme.colors.macros.protein.bg,
        theme.colors.macros.carbs.bg,
        theme.colors.macros.fat.bg,
        theme.colors.macros.fiber.bg,
      ] as [string, string, string, string],
    [theme]
  );

  if (nutritionHistory.length === 0) {
    return null;
  }

  const weightLabel = units === 'imperial' ? 'lbs' : 'kg';

  const getWeightAxis = () => {
    const weights = combinedData.map((d) => d.weight);
    const ticks = getPaddedAxisTicks(Math.min(...weights), Math.max(...weights));

    return {
      domain: [ticks[0], ticks[2]] as [number, number],
      labels: ticks.map((tick) => formatInteger(tick)),
    };
  };

  const getEnergyAxis = (maxValue: number) => {
    const ticks = getZeroBasedAxisTicks(maxValue);

    return {
      domain: [0, ticks[ticks.length - 1]] as [number, number],
      labels: ticks.map(formatAxisTick),
    };
  };

  const formatEnergy = (value: number) => `${formatInteger(Math.round(value))} ${unitLabel}`;
  const formatGrams = (value: number) =>
    t('common.weightFormatG', { value: formatInteger(Math.round(value)) });

  const renderViewSelector = () => (
    <ChipScroller gap={theme.spacing.gap.xs}>
      {(['calories', 'macros', 'combined', 'macrosCombined'] as NutritionView[]).map((v) => (
        <SkinPressable
          as="touchable"
          tone={view === v ? 'primary' : 'neutral'}
          key={v}
          accessibilityRole="button"
          accessibilityState={{ selected: view === v, disabled: isTransitioning }}
          onPress={() => handleViewChange(v)}
          disabled={isTransitioning}
          className={`rounded-tag px-2 py-1 ${
            view === v ? 'bg-accent-primary' : 'bg-bg-tint'
          } ${isTransitioning ? 'opacity-50' : ''}`}
        >
          <Text
            className={`text-[10px] font-bold ${view === v ? 'text-text-on-accent' : 'text-text-tertiary'}`}
          >
            {t(`progress.nutritionView.${v}`)}
          </Text>
        </SkinPressable>
      ))}
    </ChipScroller>
  );

  const renderChart = () => {
    switch (view) {
      case 'calories': {
        return (
          <BarChart
            accessibilityLabel={describeSeries([
              {
                label: t('progress.nutritionView.calories'),
                values: nutritionHistory.map((d) => toDisplay(d.calories)),
                format: formatEnergy,
              },
            ])}
            data={nutritionHistory.map((d) => ({ x: d.date, y: toDisplay(d.calories) }))}
            height={200}
            barColor={theme.colors.accent.primary}
            tooltipFormatter={(p) => `${formatInteger(Math.round(p.y))} ${unitLabel}`}
            xAxisLabels={xAxisLabels}
          />
        );
      }

      case 'macros': {
        return (
          <StackedBarChart
            accessibilityLabel={describeSeries([
              ...(['protein', 'carbs', 'fat', 'fiber'] as const).map((macro) => ({
                label: t(`nutrition.${macro}`),
                values: nutritionHistory.map((d) => d[macro]),
                format: formatGrams,
              })),
            ])}
            data={nutritionHistory.map((d) => ({
              x: d.date,
              segments: [
                toDisplay(d.protein * CALORIES_FOR_PROTEIN),
                toDisplay(digestibleCarbs(d.carbs, d.fiber) * CALORIES_FOR_CARBS),
                toDisplay(d.fat * CALORIES_FOR_FAT),
                toDisplay(d.fiber * CALORIES_FOR_FIBER),
              ],
            }))}
            height={200}
            stackColors={macroColors}
            xAxisLabels={xAxisLabels}
          />
        );
      }

      case 'combined': {
        const calorieAxis = getEnergyAxis(
          toDisplay(Math.max(...combinedData.map((d) => d.calories)))
        );
        const weightAxis = getWeightAxis();

        return (
          <BarLineChart
            accessibilityLabel={describeSeries([
              {
                label: t('progress.nutritionView.calories'),
                values: nutritionHistory.map((d) => toDisplay(d.calories)),
                format: formatEnergy,
              },
              {
                label: t('progress.weight'),
                values: combinedData.map((d) => d.weight),
                format: (value) => `${formatDecimal(value, 1)} ${weightLabel}`,
              },
            ])}
            data={combinedData.map((d, i) => ({
              x: i,
              steps: toDisplay(d.calories),
              heartRate: d.weight,
            }))}
            height={200}
            barSeriesLabel={t('progress.nutritionView.calories')}
            lineSeriesLabel={`${t('progress.weight')} (${weightLabel})`}
            stepsDomain={calorieAxis.domain}
            heartRateDomain={weightAxis.domain}
            leftAxisLabels={calorieAxis.labels}
            rightAxisLabels={weightAxis.labels}
            stepsFormatter={(v) => `${formatDecimal(Math.round(v), 0)} ${unitLabel}`}
            heartRateFormatter={(v) => `${formatDecimal(v, 1)} ${weightLabel}`}
            xAxisLabels={xAxisLabels}
          />
        );
      }

      case 'macrosCombined': {
        const bars = combinedData.map((d, i) => ({
          x: i,
          segments: [
            toDisplay(d.protein * CALORIES_FOR_PROTEIN),
            toDisplay(digestibleCarbs(d.carbs, d.fiber) * CALORIES_FOR_CARBS),
            toDisplay(d.fat * CALORIES_FOR_FAT),
            toDisplay(d.fiber * CALORIES_FOR_FIBER),
          ] as [number, number, number, number],
          lineValue: d.weight,
        }));
        const energyAxis = getEnergyAxis(
          Math.max(...bars.map((bar) => bar.segments.reduce((sum, value) => sum + value, 0)))
        );
        const weightAxis = getWeightAxis();

        return (
          <StackedBarLineChart
            accessibilityLabel={describeSeries([
              ...(['protein', 'carbs', 'fat', 'fiber'] as const).map((macro) => ({
                label: t(`nutrition.${macro}`),
                values: nutritionHistory.map((d) => d[macro]),
                format: formatGrams,
              })),
              {
                label: t('progress.weight'),
                values: combinedData.map((d) => d.weight),
                format: (value) => `${formatDecimal(value, 1)} ${weightLabel}`,
              },
            ])}
            data={bars}
            height={200}
            barSeriesLabel={`${t('progress.nutritionView.macros')} (${unitLabel})`}
            lineSeriesLabel={`${t('progress.weight')} (${weightLabel})`}
            stackColors={macroColors}
            stackedDomain={energyAxis.domain}
            lineDomain={weightAxis.domain}
            leftAxisLabels={energyAxis.labels}
            rightAxisLabels={weightAxis.labels}
            lineFormatter={(v) => `${formatDecimal(v, 1)} ${weightLabel}`}
            xAxisLabels={xAxisLabels}
          />
        );
      }
    }
  };

  return (
    <ProgressChartSection title={t('progress.nutrition')}>
      <View className="mb-3">{renderViewSelector()}</View>
      {renderChart()}
    </ProgressChartSection>
  );
}
