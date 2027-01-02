import { AlertCircle } from 'lucide-react-native';
import { Button } from 'platework/src/components/Button';
import { GenericCard } from 'platework/src/components/GenericCard';
import { useIsCramped } from 'platework/src/hooks/useIsCramped';
import { SkinBox, useSkinInk } from 'platework/src/skin/SkinBox';
import { isPlated } from 'platework/src/theme/skin';
import React, { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Text, View } from 'react-native';

import { BarChart, type BarChartDataPoint } from '@/components/charts/BarChart';
import { ConfettiActivity } from '@/context/ConfettiInteractionsContext';
import { EatingPhase } from '@/database/models';
import type NutritionCheckin from '@/database/models/NutritionCheckin';
import {
  CheckinMetrics,
  NutritionCheckinService,
} from '@/database/services/NutritionCheckinService';
import { NutritionGoalService } from '@/database/services/NutritionGoalService';
import { useChartSummary } from '@/hooks/useChartSummary';
import { useConfettiTrigger } from '@/hooks/useConfettiTrigger';
import { useDefaultNutritionGoals } from '@/hooks/useDefaultNutritionGoals';
import { useEnergyUnit } from '@/hooks/useEnergyUnit';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useIntakeMask } from '@/hooks/useIntakeMask';
import { useKeyedAsync } from '@/hooks/useKeyedAsync';
import { NestedModalScope, useCloseAfterNestedModals } from '@/hooks/useNestedModalGuard';
import { useNutritionGoalForDate } from '@/hooks/useNutritionGoalForDate';
import { useSettings } from '@/hooks/useSettings';
import { useSubModalVisibility } from '@/hooks/useSubModalVisibility';
import { useTheme } from '@/hooks/useTheme';
import { localCalendarDayPlusDays, localDayStartMs } from '@/utils/calendarDate';
import { handleError } from '@/utils/handleError';
import {
  isDynamicNutritionGoalValid,
  normalizeNutritionGoalTargetWeight,
} from '@/utils/nutritionGoalHelpers';
import { kgToDisplay } from '@/utils/unitConversion';
import { getWeightUnitI18nKey } from '@/utils/units';

import { FullScreenModal } from './FullScreenModal';
import { NutritionGoals, NutritionGoalsModal } from './NutritionGoalsModal';

type CheckinModalProps = {
  checkinId: string | null;
  visible: boolean;
  onClose: () => void;
};

type CheckinData = { checkin: NutritionCheckin | null; metrics: CheckinMetrics | null };

const NO_CHECKIN_DATA: CheckinData = { checkin: null, metrics: null };

async function loadCheckinData(checkinId: string): Promise<CheckinData> {
  const checkin = await NutritionCheckinService.getById(checkinId);
  if (!checkin) {
    return NO_CHECKIN_DATA;
  }

  const metrics = await NutritionCheckinService.getCheckinMetrics(checkin);
  return { checkin, metrics };
}

export function CheckinDetailsModal({ checkinId, visible, onClose }: CheckinModalProps) {
  const nested = useCloseAfterNestedModals(onClose);
  const theme = useTheme();
  const warningInk = useSkinInk('warning');
  const { t } = useTranslation();
  const { describeSeries } = useChartSummary();
  const { triggerConfetti, showConfetti } = useConfettiTrigger();
  const { goal: currentGoal } = useNutritionGoalForDate();
  const { units } = useSettings();
  const intake = useIntakeMask();
  const { formatEnergy, formatEnergyWithUnit, unitLabel } = useEnergyUnit();
  const { formatDecimal, formatInteger } = useFormatAppNumber();
  const cramped = useIsCramped();
  const { value: checkinData, isLoading } = useKeyedAsync(
    checkinId,
    loadCheckinData,
    NO_CHECKIN_DATA,
    { scope: 'CheckinDetailsModal.loadData' }
  );
  const { checkin, metrics } = checkinData;
  const [isNutritionGoalsModalVisible, setIsNutritionGoalsModalVisible] =
    useSubModalVisibility(visible);

  const { defaults: computedDefaults } = useDefaultNutritionGoals(
    (currentGoal?.eatingPhase as EatingPhase) ?? 'maintain'
  );

  const initialGoals = useMemo<
    Partial<NutritionGoals> & {
      totalCalories: number;
      protein: number;
      carbs: number;
      fats: number;
      fiber: number;
      eatingPhase: EatingPhase;
    }
  >(() => {
    if (!currentGoal) {
      return computedDefaults;
    }

    return {
      totalCalories: currentGoal.totalCalories,
      protein: currentGoal.protein,
      carbs: currentGoal.carbs,
      fats: currentGoal.fats,
      fiber: currentGoal.fiber,
      eatingPhase: currentGoal.eatingPhase as EatingPhase,
      targetWeight: normalizeNutritionGoalTargetWeight(currentGoal.targetWeight),
      targetBodyFat: currentGoal.targetBodyFat,
      targetBMI: currentGoal.targetBmi,
      targetFFMI: currentGoal.targetFfmi,
      targetDate: currentGoal.targetDate ?? null,
      isDynamic: currentGoal.isDynamic,
      targetMode: currentGoal.targetMode ?? (currentGoal.isDynamic ? 'daily' : 'manual'),
    };
  }, [currentGoal, computedDefaults]);

  const handleReadjust = async () => {
    if (!checkin || !metrics) {
      return;
    }

    setIsNutritionGoalsModalVisible(true);
  };

  const handleGoalsSave = async (goals: NutritionGoals) => {
    if (!isDynamicNutritionGoalValid(goals)) {
      handleError(
        new Error(t('nutritionGoals.dynamicRequiredFields')),
        'CheckinDetailsModal.validate',
        {
          snackbarMessage: t('nutritionGoals.dynamicRequiredFields'),
        }
      );

      return;
    }

    try {
      const newGoal = await NutritionGoalService.saveGoals(
        {
          totalCalories: goals.totalCalories,
          protein: goals.protein,
          carbs: goals.carbs,
          fats: goals.fats,
          fiber: goals.fiber,
          eatingPhase: goals.eatingPhase,
          targetWeight: goals.targetWeight ?? undefined,
          targetBodyFat: goals.targetBodyFat ?? undefined,
          targetBMI: goals.targetBMI ?? undefined,
          targetFFMI: goals.targetFFMI ?? undefined,
          targetDate: goals.targetDate ?? null,
          isDynamic: goals.isDynamic ?? false,
          targetMode: goals.targetMode,
        },
        false
      );
      await NutritionGoalService.regenerateCheckins(newGoal.id);
      if (checkin && metrics) {
        await NutritionCheckinService.update(checkin.id, { status: metrics.status });
      }

      triggerConfetti(ConfettiActivity.FIRST_MANUAL_NUTRITION_GOAL);
      nested.closeAfterNested();
    } catch (e) {
      handleError(e, 'CheckinDetailsModal.handleSave', {
        snackbarMessage: t('nutritionGoals.errorSaving'),
      });
    }
  };

  const handleKeepMacros = async () => {
    if (!checkin || !metrics) {
      return;
    }

    await NutritionCheckinService.update(checkin.id, { status: metrics.status });
    onClose();
  };

  if (isLoading || !checkin || !metrics) {
    return (
      <FullScreenModal visible={visible} onClose={onClose} title={t('nutrition.checkin.title')}>
        <View className="items-center justify-center" style={{ paddingVertical: 80 }}>
          <ActivityIndicator color={theme.colors.accent.primary} />
        </View>
        <NestedModalScope closer={nested}>
          <NutritionGoalsModal
            visible={isNutritionGoalsModalVisible}
            onClose={() => setIsNutritionGoalsModalVisible(false)}
            onSave={handleGoalsSave}
            initialGoals={initialGoals}
          />
        </NestedModalScope>
      </FullScreenModal>
    );
  }

  const {
    trendWeight,
    targetWeightDelta,
    avgCalories,
    consistency,
    avgBodyFat,
    activeMinutes,
    activeMinutesTrend,
    dailyWeights,
    workoutsCount,
    weekInfo,
    status,
    hasEnoughData,
    hasTrendData,
  } = metrics;

  const displayActualWeight = kgToDisplay(trendWeight, units);
  const displayTargetWeight = kgToDisplay(checkin.targetWeight, units);
  const displayTrend = kgToDisplay(Math.abs(targetWeightDelta), units);
  const trendColor =
    targetWeightDelta <= 0 ? theme.colors.accent.primary : theme.colors.status.warning;
  const weightUnitKey = getWeightUnitI18nKey(units);
  let statusColor = theme.colors.status.warning;
  if (status === 'onTrack') {
    statusColor = theme.colors.accent.primary;
  } else if (status === 'ahead') {
    statusColor = theme.colors.status.info;
  }

  return (
    <FullScreenModal
      visible={visible}
      onClose={onClose}
      title={t('nutrition.checkin.title')}
      showConfetti={showConfetti}
      footer={
        <>
          <Button
            label={t('nutrition.checkin.readjust')}
            variant="gradientCta"
            width="full"
            size="md"
            onPress={handleReadjust}
            style={{ marginBottom: 12 }}
          />
          <Button
            label={t('nutrition.checkin.keepMacros')}
            variant="outline"
            width="full"
            size="md"
            onPress={handleKeepMacros}
            style={
              isPlated(theme.skin)
                ? undefined
                : { backgroundColor: theme.colors.background.card, borderColor: 'transparent' }
            }
          />
        </>
      }
    >
      <View style={{ padding: 24 }}>
        <View className="mb-12 items-center">
          <View
            className="h-48 w-48 items-center justify-center rounded-full border-[10px]"
            style={{
              borderColor: statusColor,
            }}
          >
            <Text
              className="text-center text-2xl font-bold leading-7 text-text-primary"
              style={{ fontSize: 28 }}
            >
              {status ? t(`nutrition.checkin.${status}`).replace(' ', '\n') : '---'}
            </Text>
          </View>
          <Text className="mt-8 text-3xl font-bold tabular-nums text-text-primary">
            {status ? t(`nutrition.checkin.headline.${status}`) : '---'}
          </Text>
          <Text
            className="mt-2 px-4 text-center text-base font-medium opacity-60"
            style={{ color: theme.colors.text.secondary }}
          >
            {status ? t(`nutrition.checkin.subtext.${status}`) : '---'}
          </Text>
        </View>

        {!hasEnoughData ? (
          <SkinBox
            tone="warning"
            className="mb-8 flex-row items-center gap-3 rounded-card border p-4"
            style={{
              backgroundColor: theme.colors.tint.amber10,
              borderColor: theme.colors.status.amber,
            }}
          >
            <AlertCircle size={20} color={warningInk ?? theme.colors.status.amber} />
            <Text
              className="flex-1 text-sm font-medium"
              style={{ color: warningInk ?? theme.colors.status.amber }}
            >
              {t(
                hasTrendData
                  ? 'nutrition.checkin.sparseTrendWarning'
                  : 'nutrition.checkin.notEnoughDataWarning'
              )}
            </Text>
          </SkinBox>
        ) : null}

        <GenericCard
          variant="flat"
          containerStyle={{
            padding: 20,
            marginBottom: 32,
            backgroundColor: theme.colors.background.neutralWash,
            borderColor: theme.colors.border.accent,
          }}
        >
          <View className="flex-row flex-wrap justify-between gap-x-4 gap-y-3">
            <View className="grow basis-[150px]">
              <Text className="text-xs font-semibold text-text-tertiary">
                {t('nutrition.checkin.weightTrend')}
              </Text>
              <View className="mt-1 flex-row flex-wrap items-baseline gap-y-1">
                <Text className="text-3xl font-bold tabular-nums text-text-primary">
                  {formatDecimal(displayActualWeight, 1)}
                </Text>
                <Text className="ml-1 text-base font-semibold text-text-tertiary">
                  {t(weightUnitKey, { value: '' })}
                </Text>
                <View
                  className="ml-3 rounded-inner px-2 py-0.5"
                  style={{ backgroundColor: trendColor + '22' }}
                >
                  <Text className="text-xs font-semibold" style={{ color: trendColor }}>
                    {targetWeightDelta > 0 ? '+' : '-'}
                    {formatDecimal(displayTrend, 1)}
                    {t(weightUnitKey, { value: '' })}
                  </Text>
                </View>
              </View>
            </View>
            <View className="shrink-0 items-end">
              <Text className="text-xs font-semibold text-text-tertiary">
                {t('nutrition.checkin.target')}
              </Text>
              <Text className="mt-1 text-xl font-bold text-text-primary">
                {formatDecimal(displayTargetWeight, 1)}
                <Text className="text-sm font-medium text-text-tertiary">
                  {' '}
                  {t(weightUnitKey, { value: '' })}
                </Text>
              </Text>
            </View>
          </View>

          <BarChart
            accessibilityLabel={describeSeries([
              {
                values: dailyWeights.filter((weight) => weight > 0),
                format: (value) =>
                  t(weightUnitKey, { value: formatDecimal(kgToDisplay(value, units), 1) }),
              },
            ])}
            data={dailyWeights.map((y: number, i: number): BarChartDataPoint => ({ x: i, y }))}
            height={100}
            barColor={theme.colors.accent.primary}
            innerPadding={0.3}
            xAxisLabels={dailyWeights.map((_w: number, i: number) => {
              const dayInstant = localCalendarDayPlusDays(
                new Date(localDayStartMs(new Date())),
                -(6 - i)
              );
              const dayKey = (['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'] as const)[
                dayInstant.getDay()
              ];
              return {
                label: cramped
                  ? t(`common.days.letter.${dayKey}`)
                  : t(`common.days.short.${dayKey}`),
                positionPercent: (i / 6) * 100,
              };
            })}
            marginTop={24}
            showGridLines={false}
          />
        </GenericCard>

        <View className="mb-4 flex-row items-center justify-between">
          <Text className="text-lg font-semibold text-text-primary">
            {t('nutrition.checkin.weeklyBreakdown')}
          </Text>
          <View
            className="rounded-tag px-3 py-1"
            style={{ backgroundColor: theme.colors.background.card }}
          >
            <Text className="text-xs font-semibold" style={{ color: theme.colors.accent.primary }}>
              {t('nutrition.checkin.weekProgress', {
                current: weekInfo.current,
                total: weekInfo.total,
              })}
            </Text>
          </View>
        </View>

        <GenericCard
          variant="flat"
          containerStyle={{
            padding: 20,
            marginBottom: 24,
            backgroundColor: theme.colors.background.neutralWash,
            borderColor: theme.colors.border.accent,
          }}
        >
          <Text className="text-base font-medium leading-relaxed text-text-secondary">
            {t('nutrition.checkin.summaryIntro', {
              target: formatEnergyWithUnit(currentGoal?.totalCalories ?? 0),
            })}
            <Text style={[{ color: theme.colors.status.warning }, intake.blur]}>
              {' '}
              {intake.isHidden
                ? t('common.labelColonValue', {
                    label: t('common.time.daily'),
                    value: `0 ${unitLabel}`,
                  })
                : `${formatEnergy(avgCalories)} ${unitLabel}/${t('common.time.daily').toLowerCase()}`}
            </Text>
            . {t('nutrition.checkin.summaryOutro')}
            <Text
              style={{
                color:
                  workoutsCount > 0 ? theme.colors.accent.primary : theme.colors.status.warning,
              }}
            >
              {' '}
              {workoutsCount > 0
                ? `${workoutsCount} ${t('nutrition.checkin.workoutsCount')}`
                : t('nutrition.checkin.noWorkouts')}
            </Text>{' '}
            {t('nutrition.checkin.withHighIntensity')}
          </Text>

          <View className="mt-8 flex-row gap-4">
            <SkinBox
              className="flex-1 rounded-card p-4"
              style={{
                borderWidth: 1,
                borderColor: theme.colors.border.accent,
                backgroundColor: theme.colors.background.primary,
              }}
            >
              <Text className="text-xs font-semibold text-text-tertiary">
                {t('nutrition.checkin.avgIntake')}
              </Text>
              <Text className="mt-1 text-xl font-bold text-text-primary" style={intake.blur}>
                {intake.mask(formatEnergy(avgCalories))}{' '}
                <Text className="text-xs font-medium text-text-tertiary">{unitLabel}</Text>
              </Text>
            </SkinBox>
            <SkinBox
              className="flex-1 rounded-card p-4"
              style={{
                borderWidth: 1,
                borderColor: theme.colors.border.accent,
                backgroundColor: theme.colors.background.primary,
              }}
            >
              <Text className="text-xs font-semibold text-text-tertiary">
                {t('nutrition.checkin.consistency')}
              </Text>
              <Text className="mt-1 text-xl font-bold text-text-primary">
                {consistency}%{' '}
                <Text className="text-xs font-medium text-text-tertiary">
                  {t('nutrition.checkin.rate')}
                </Text>
              </Text>
            </SkinBox>
          </View>

          <View className="mt-4 flex-row gap-4">
            <SkinBox
              className="flex-1 rounded-card p-4"
              style={{
                borderWidth: 1,
                borderColor: theme.colors.border.accent,
                backgroundColor: theme.colors.background.primary,
              }}
            >
              <Text className="text-xs font-semibold text-text-tertiary">
                {t('nutrition.checkin.avgBodyFat')}
              </Text>
              <Text className="mt-1 text-xl font-bold text-text-primary">
                {avgBodyFat != null ? formatDecimal(avgBodyFat, 1) : '--'}%
              </Text>
              <Text className="mt-1 text-xs font-medium text-text-tertiary">
                {checkin.targetBodyFat != null
                  ? t('nutrition.checkin.targetShort', {
                      value: formatDecimal(checkin.targetBodyFat, 1),
                    })
                  : null}
              </Text>
            </SkinBox>
            <SkinBox
              className="flex-1 rounded-card p-4"
              style={{
                borderWidth: 1,
                borderColor: theme.colors.border.accent,
                backgroundColor: theme.colors.background.primary,
              }}
            >
              <Text className="text-xs font-semibold text-text-tertiary">
                {t('nutrition.checkin.activeMinutes')}
              </Text>
              <Text className="mt-1 text-xl font-bold text-text-primary">
                {formatInteger(activeMinutes)}
              </Text>
              {activeMinutesTrend !== null ? (
                <Text
                  className="mt-1 text-xs font-medium"
                  style={{
                    color:
                      activeMinutesTrend >= 0
                        ? theme.colors.accent.primary
                        : theme.colors.status.warning,
                  }}
                >
                  {t('nutrition.checkin.vsLastWeek', {
                    prefix: activeMinutesTrend >= 0 ? '+' : '',
                    value: formatInteger(activeMinutesTrend),
                  })}
                </Text>
              ) : null}
            </SkinBox>
          </View>
        </GenericCard>
        <View pointerEvents="none" style={{ height: theme.spacing.margin['3xl'] }} />
      </View>
      <NestedModalScope closer={nested}>
        <NutritionGoalsModal
          visible={isNutritionGoalsModalVisible}
          onClose={() => setIsNutritionGoalsModalVisible(false)}
          onSave={handleGoalsSave}
          initialGoals={initialGoals}
        />
      </NestedModalScope>
    </FullScreenModal>
  );
}
