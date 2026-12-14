import i18n from 'i18next';
import { AlertCircle, CheckCircle2 } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, Text, useWindowDimensions, View } from 'react-native';

import { GenericCard } from '@/components/cards/GenericCard';
import { StatStrip } from '@/components/StatStrip';
import { MenuButton } from '@/components/theme/MenuButton';
import { SKELETON_HIDDEN_PROPS, useSkeletonMask } from '@/components/theme/SkeletonLoader';
import { useDisplayFont } from '@/hooks/useDisplayFont';
import { useEnergyUnit } from '@/hooks/useEnergyUnit';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useTheme } from '@/hooks/useTheme';
import { blurFilter } from '@/utils/blurFilter';
import { isPlated } from '@/utils/skin';

import {
  calculateDailySummaryMetrics,
  getProgressBarColor,
  getStatusLabel,
  isNarrowLayout,
  MacroValue,
  toWholeMacros,
} from './utils';

export type WeeklyAverages = {
  calories: number;
  protein: number;
  carbs: number;
  fats: number;
  fiber: number;
};

type DailySummaryCardProps = {
  calories: {
    consumed: number;
    goal: number;
  };
  macros?: {
    protein: MacroValue;
    carbs: MacroValue;
    fats: MacroValue;
    fiber: MacroValue;
  };
  secondaryNutrients?: {
    alcohol?: number;
  };
  highlightThresholdStyle?: 'default' | 'none' | 'simple';
  menu?: {
    onPress: () => void;
    accessibilityLabel: string;
    testID?: string;
  };
  intuitiveMode?: boolean;
  nutritionDisplay?: string;
  weeklyAverages?: WeeklyAverages;
  isLoading?: boolean;
};

export function DailySummaryCard({
  calories,
  macros: loggedMacros,
  secondaryNutrients,
  highlightThresholdStyle = 'none',
  menu,
  intuitiveMode = false,
  nutritionDisplay = '11111',
  weeklyAverages,
  isLoading = false,
}: DailySummaryCardProps) {
  const showCarbs = nutritionDisplay[0] !== '0';
  const showProtein = nutritionDisplay[1] !== '0';
  const showFats = nutritionDisplay[2] !== '0';
  const showFiber = nutritionDisplay[3] !== '0';
  const showAlcohol = nutritionDisplay[4] !== '0';
  const { width: windowWidth } = useWindowDimensions();
  const theme = useTheme();
  const displayFont = useDisplayFont();
  const plated = isPlated(theme.skin);
  const { t } = useTranslation();
  const { formatInteger } = useFormatAppNumber();
  const { formatEnergy, unitLabel } = useEnergyUnit();
  const mask = useSkeletonMask(isLoading, theme.colors.colorfulCard.track);

  const [pageWidth, setPageWidth] = useState(windowWidth);
  const [currentPage, setCurrentPage] = useState(0);
  const hasWeeklyData = weeklyAverages != null;

  const consumed = Math.round(calories.consumed);
  const remaining = calories.goal - consumed;
  const macros = loggedMacros && toWholeMacros(loggedMacros);
  const alcohol = Math.round(secondaryNutrients?.alcohol ?? 0);

  const enabledMacrosCount = [showCarbs, showProtein, showFats, showFiber].filter(Boolean).length;

  const [isNarrowProtein, isNarrowCarbs, isNarrowFats, isNarrowFiber] = isNarrowLayout(
    i18n.resolvedLanguage ?? i18n.language,
    windowWidth,
    macros
      ? {
          protein: macros.protein.value,
          carbs: macros.carbs.value,
          fats: macros.fats.value,
          fiber: macros.fiber.value,
        }
      : undefined,
    macros
      ? {
          protein: macros.protein.goal,
          carbs: macros.carbs.goal,
          fats: macros.fats.goal,
          fiber: macros.fiber.goal,
        }
      : undefined,
    enabledMacrosCount
  );
  const highlightThresholds = highlightThresholdStyle === 'default';
  const showColoredIndicators =
    highlightThresholdStyle === 'default' || highlightThresholdStyle === 'simple';

  const {
    calorieProgress,
    calorieStatus,
    proteinProgress,
    proteinStatus,
    carbsProgress,
    carbsStatus,
    fatsProgress,
    fatsStatus,
    fiberProgress,
    fiberStatus,
  } = calculateDailySummaryMetrics({ consumed, goal: calories.goal }, macros);

  const dailyMacroItems = macros
    ? [
        ...(showProtein
          ? [
              {
                label: isNarrowProtein
                  ? t('dailySummaryCard.proteinShort')
                  : t('dailySummaryCard.protein'),
                value: macros.protein.value,
                goal: macros.protein.goal,
                progress: proteinProgress,
                status: proteinStatus,
              },
            ]
          : []),
        ...(showCarbs
          ? [
              {
                label: isNarrowCarbs
                  ? t('dailySummaryCard.carbsShort')
                  : t('dailySummaryCard.carbs'),
                value: macros.carbs.value,
                goal: macros.carbs.goal,
                progress: carbsProgress,
                status: carbsStatus,
              },
            ]
          : []),
        ...(showFats
          ? [
              {
                label: isNarrowFats ? t('dailySummaryCard.fatsShort') : t('dailySummaryCard.fats'),
                value: macros.fats.value,
                goal: macros.fats.goal,
                progress: fatsProgress,
                status: fatsStatus,
              },
            ]
          : []),
        ...(showFiber && macros.fiber.goal > 0
          ? [
              {
                label: isNarrowFiber
                  ? t('dailySummaryCard.fiberShort')
                  : t('dailySummaryCard.fiber'),
                value: macros.fiber.value,
                goal: macros.fiber.goal,
                progress: fiberProgress,
                status: fiberStatus,
              },
            ]
          : []),
      ]
    : [];

  const weeklyMacroItems =
    macros && weeklyAverages
      ? [
          ...(showProtein
            ? [
                {
                  label: isNarrowProtein
                    ? t('dailySummaryCard.proteinShort')
                    : t('dailySummaryCard.protein'),
                  value: weeklyAverages.protein,
                },
              ]
            : []),
          ...(showCarbs
            ? [
                {
                  label: isNarrowCarbs
                    ? t('dailySummaryCard.carbsShort')
                    : t('dailySummaryCard.carbs'),
                  value: weeklyAverages.carbs,
                },
              ]
            : []),
          ...(showFats
            ? [
                {
                  label: isNarrowFats
                    ? t('dailySummaryCard.fatsShort')
                    : t('dailySummaryCard.fats'),
                  value: weeklyAverages.fats,
                },
              ]
            : []),
          ...(showFiber && macros.fiber.goal > 0
            ? [
                {
                  label: isNarrowFiber
                    ? t('dailySummaryCard.fiberShort')
                    : t('dailySummaryCard.fiber'),
                  value: weeklyAverages.fiber,
                },
              ]
            : []),
        ]
      : [];

  const remainingLabel = t(remaining >= 0 ? 'dailySummaryCard.remaining' : 'dailySummaryCard.over');
  const remainingValue = Math.abs(remaining);
  const remainingText = `${formatEnergy(remainingValue)} ${remainingLabel}`;
  const menuButton = menu ? (
    <MenuButton {...menu} size="sm" color={theme.colors.colorfulCard.ink} />
  ) : null;
  const card = (
    <GenericCard
      variant="hero"
      decor={[
        { shape: 'sparks', tone: 'pink', anchor: 'topRight', size: 20 },
        { shape: 'squiggle', tone: 'yellow', anchor: 'bottomLeft', size: 30 },
      ]}
    >
      <View
        onLayout={(e) => {
          const w = e.nativeEvent.layout.width;
          if (w > 0 && w !== pageWidth) {
            setPageWidth(w);
          }
        }}
        style={{ overflow: 'hidden' }}
      >
        <ScrollView
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          scrollEnabled={hasWeeklyData}
          scrollEventThrottle={16}
          onScroll={(e) => {
            if (!(pageWidth > 0)) {
              return;
            }

            const page = Math.round(e.nativeEvent.contentOffset.x / pageWidth);
            if (page !== currentPage) {
              setCurrentPage(page);
            }
          }}
        >
          <View
            style={{ width: pageWidth, ...(plated ? { paddingTop: 28, paddingBottom: 28 } : {}) }}
            className="gap-3 p-4"
          >
            <View className="gap-2">
              <View className="flex-row items-center justify-between">
                <View className="flex-row items-start gap-1">
                  {mask(
                    <Text
                      className="text-4xl font-bold tabular-nums"
                      style={{
                        color: theme.colors.colorfulCard.ink,
                        ...(plated ? { ...displayFont, paddingRight: 4 } : {}),
                        ...(intuitiveMode ? blurFilter(8) : {}),
                      }}
                    >
                      {intuitiveMode ? '00' : formatEnergy(consumed)}
                    </Text>
                  )}

                  <View className="flex-col" style={{ marginTop: theme.spacing.margin.md }}>
                    {mask(
                      <Text
                        className="font-semibold tabular-nums"
                        style={{
                          fontSize: theme.typography.fontSize.sm,
                          color: theme.colors.colorfulCard.inkSecondary,
                        }}
                      >
                        {`/ ${formatEnergy(calories.goal)}`}
                      </Text>
                    )}
                    {mask(
                      <Text
                        className="font-semibold tabular-nums"
                        style={{
                          fontSize: theme.typography.fontSize.xs,
                          color: theme.colors.colorfulCard.inkSecondary,
                        }}
                      >
                        {unitLabel}
                      </Text>
                    )}
                  </View>
                </View>

                {highlightThresholds && calorieStatus === 'reached' ? (
                  <CheckCircle2 size={24} color={theme.colors.status.success} strokeWidth={2.5} />
                ) : null}
                {highlightThresholds && calorieStatus === 'exceeded' ? (
                  <AlertCircle size={24} color={theme.colors.status.warning} strokeWidth={2.5} />
                ) : null}
                {menuButton}
              </View>

              <View className="gap-1.5">
                <View className="flex-row items-center justify-between">
                  {mask(
                    intuitiveMode ? (
                      <View className="flex-row items-center gap-1">
                        <Text
                          className="text-xs font-semibold tabular-nums"
                          style={{
                            color: theme.colors.colorfulCard.ink,
                            ...blurFilter(5),
                            ...(plated ? { ...displayFont, paddingRight: 4 } : {}),
                          }}
                        >
                          {'00'}
                        </Text>
                        <Text
                          className="text-xs font-semibold tabular-nums"
                          style={{ color: theme.colors.colorfulCard.ink }}
                        >
                          {t('dailySummaryCard.remaining')}
                        </Text>
                      </View>
                    ) : (
                      <Text
                        className="text-xs font-semibold tabular-nums"
                        style={{ color: theme.colors.colorfulCard.ink }}
                      >
                        {plated ? (
                          <>
                            <Text style={{ ...displayFont, paddingRight: 4 }}>
                              {formatEnergy(remainingValue)}
                            </Text>{' '}
                            {remainingLabel}
                          </>
                        ) : (
                          remainingText
                        )}
                      </Text>
                    )
                  )}
                  <View className="flex-row items-center gap-2">
                    {highlightThresholds && calorieStatus !== 'not-reached' ? (
                      <Text
                        className="text-xs font-semibold tabular-nums"
                        style={{
                          color: getProgressBarColor(calorieStatus, theme),
                        }}
                      >
                        {getStatusLabel(calorieStatus, t)}
                      </Text>
                    ) : null}
                  </View>
                </View>
                <View
                  className="h-1.5 overflow-hidden rounded-full"
                  style={{ backgroundColor: theme.colors.colorfulCard.track }}
                >
                  <View
                    className="h-full rounded-full"
                    style={{
                      width:
                        intuitiveMode || isLoading ? '0%' : `${Math.min(calorieProgress, 100)}%`,
                      backgroundColor: showColoredIndicators
                        ? getProgressBarColor(calorieStatus, theme)
                        : theme.colors.colorfulCard.ink,
                    }}
                  />
                </View>
              </View>
            </View>

            {dailyMacroItems.length > 0 ? (
              <View className="flex-row gap-2">
                {dailyMacroItems.map((macro) => (
                  <View key={macro.label} className="min-w-0 flex-1 gap-1.5">
                    <View className="gap-0.5">
                      {mask(
                        <Text
                          className="font-semibold tabular-nums"
                          numberOfLines={1}
                          style={{
                            fontSize: theme.typography.fontSize.xxs,
                            color: theme.colors.colorfulCard.inkSecondary,
                          }}
                        >
                          {macro.label}
                        </Text>,
                        'w-3/5'
                      )}
                      {highlightThresholds && macro.status === 'reached' ? (
                        <CheckCircle2
                          size={16}
                          color={theme.colors.status.success}
                          strokeWidth={2.5}
                        />
                      ) : null}
                      {highlightThresholds && macro.status === 'exceeded' ? (
                        <AlertCircle
                          size={16}
                          color={theme.colors.status.warning}
                          strokeWidth={2.5}
                        />
                      ) : null}
                      {!highlightThresholds || macro.status === 'not-reached'
                        ? mask(
                            <View className="flex-row flex-wrap items-baseline">
                              <Text
                                className="text-xs font-semibold tabular-nums"
                                style={{
                                  color: showColoredIndicators
                                    ? getProgressBarColor(macro.status, theme)
                                    : theme.colors.colorfulCard.ink,
                                  ...(intuitiveMode ? blurFilter(4) : {}),
                                }}
                              >
                                {intuitiveMode ? '0' : formatInteger(macro.value)}
                              </Text>
                              <Text
                                className="text-xs font-normal"
                                style={{
                                  color: showColoredIndicators
                                    ? getProgressBarColor(macro.status, theme)
                                    : theme.colors.colorfulCard.ink,
                                }}
                              >
                                {`/${t('common.weightFormatG', { value: formatInteger(macro.goal) })}`}
                              </Text>
                            </View>
                          )
                        : null}
                    </View>
                    <View
                      className="h-1 overflow-hidden rounded-full"
                      style={{ backgroundColor: theme.colors.colorfulCard.track }}
                    >
                      <View
                        className="h-full rounded-full"
                        style={{
                          width:
                            intuitiveMode || isLoading ? '0%' : `${Math.min(macro.progress, 100)}%`,
                          backgroundColor: showColoredIndicators
                            ? getProgressBarColor(macro.status, theme)
                            : theme.colors.colorfulCard.ink,
                        }}
                      />
                    </View>
                  </View>
                ))}
              </View>
            ) : null}

            {showAlcohol && alcohol > 0 ? (
              <View
                className="flex-row items-center justify-start pt-2"
                style={{
                  borderTopWidth: 1,
                  borderTopColor: theme.colors.text.primary30,
                  marginTop: theme.spacing.margin.xs,
                }}
              >
                <Text
                  className="font-medium"
                  style={{
                    fontSize: theme.typography.fontSize.xxs,
                    color: theme.colors.colorfulCard.inkSecondary,
                  }}
                >
                  {t('dailySummaryCard.alcoholLabel')}
                </Text>
                <Text
                  className="ml-1.5 font-semibold"
                  style={{
                    fontSize: theme.typography.fontSize.xxs,
                    color: theme.colors.colorfulCard.ink,
                    ...(intuitiveMode ? blurFilter(4) : {}),
                  }}
                >
                  {t('dailySummaryCard.alcohol')}{' '}
                  {t('common.weightFormatG', {
                    value: intuitiveMode ? 0 : formatInteger(alcohol),
                  })}
                </Text>
              </View>
            ) : null}
          </View>

          {hasWeeklyData ? (
            <View
              style={{ width: pageWidth, ...(plated ? { paddingTop: 28, paddingBottom: 28 } : {}) }}
              className="gap-3 p-4"
            >
              <View className="flex-row items-center justify-between">
                <View className="flex-row items-start gap-1">
                  <Text
                    className="text-4xl font-bold tabular-nums"
                    style={{
                      color: theme.colors.colorfulCard.ink,
                      ...(plated ? { ...displayFont, paddingRight: 4 } : {}),
                      ...(intuitiveMode ? blurFilter(8) : {}),
                    }}
                  >
                    {intuitiveMode ? '00' : formatEnergy(weeklyAverages!.calories)}
                  </Text>
                  <View className="flex-col">
                    <Text
                      className="font-semibold tabular-nums"
                      style={{
                        fontSize: theme.typography.fontSize.sm,
                        color: theme.colors.colorfulCard.inkSecondary,
                        marginTop: theme.spacing.margin.md,
                      }}
                    >
                      {unitLabel}
                    </Text>
                    <Text
                      className="font-semibold tabular-nums"
                      style={{
                        fontSize: theme.typography.fontSize.xs,
                        color: theme.colors.colorfulCard.inkSecondary,
                      }}
                    >
                      {t('dailySummaryCard.weeklyAvg')}
                    </Text>
                  </View>
                </View>
                {menuButton}
              </View>

              <StatStrip
                items={weeklyMacroItems.map((macro) => ({
                  key: macro.label,
                  value: intuitiveMode ? '0' : formatInteger(Math.round(macro.value)),
                  unit: 'g',
                  label: macro.label,
                  valueColor: theme.colors.colorfulCard.ink,
                  valueStyle: intuitiveMode ? blurFilter(4) : undefined,
                }))}
                palette={{
                  background: theme.colors.colorfulCard.panel,
                  border: theme.colors.text.primary30,
                  label: theme.colors.colorfulCard.inkSecondary,
                  unit: theme.colors.colorfulCard.inkSecondary,
                }}
              />
            </View>
          ) : null}
        </ScrollView>

        {hasWeeklyData ? (
          <View className="flex-row justify-center gap-1.5 pb-2">
            {[0, 1].map((i) => (
              <View
                key={i}
                style={{
                  width: currentPage === i ? 16 : 6,
                  height: 5,
                  borderRadius: 3,
                  backgroundColor: isLoading
                    ? theme.colors.colorfulCard.track
                    : theme.colors.colorfulCard.ink,
                  opacity: currentPage === i ? 1 : 0.4,
                }}
              />
            ))}
          </View>
        ) : null}
      </View>
    </GenericCard>
  );

  if (!isLoading) {
    return card;
  }

  return <View {...SKELETON_HIDDEN_PROPS}>{card}</View>;
}
