import { Trash2 } from 'lucide-react-native';
import { Button } from 'platework/src/components/Button';
import { GenericCard } from 'platework/src/components/GenericCard';
import { SkinBox, useSkinInk } from 'platework/src/skin/SkinBox';
import { ReactNode, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, Text, View } from 'react-native';

import { LineChart, type LineChartDataPoint } from '@/components/charts/LineChart';
import type ExerciseGoal from '@/database/models/ExerciseGoal';
import { useChartSummary } from '@/hooks/useChartSummary';
import { useExerciseGoalProgress } from '@/hooks/useExerciseGoalProgress';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useSettings } from '@/hooks/useSettings';
import { useTheme } from '@/hooks/useTheme';
import {
  getPaddedYDomain,
  getTimeSeriesXDomain,
  getXAxisLabels,
  type XAxisLabel,
} from '@/utils/chartUtils';
import { formatDisplayWeightKg } from '@/utils/formatDisplayWeight';
import { getWeightUnitI18nKey } from '@/utils/units';

import { FullScreenModal } from './FullScreenModal';

interface ExerciseGoalDetailModalProps {
  visible: boolean;
  goal: ExerciseGoal | null;
  onClose: () => void;
  onDelete?: () => void;
  children?: ReactNode;
}

export function ExerciseGoalDetailModal({
  visible,
  goal,
  onClose,
  onDelete,
  children,
}: ExerciseGoalDetailModalProps) {
  const { t } = useTranslation();
  const { describeSeries } = useChartSummary();
  const theme = useTheme();
  const successInk = useSkinInk('success');
  const infoInk = useSkinInk('info');
  const warningInk = useSkinInk('warning');
  const errorInk = useSkinInk('error');
  const { units } = useSettings();
  const { locale, formatRoundedDecimal } = useFormatAppNumber();
  const weightUnitKey = getWeightUnitI18nKey(units);
  const { projection, dataPoints, sessionsThisWeek } = useExerciseGoalProgress(
    goal ?? ({} as ExerciseGoal)
  );

  const chartData = useMemo<LineChartDataPoint[]>(() => {
    if (!dataPoints || dataPoints.length === 0) {
      return [];
    }

    return dataPoints.map((dp) => ({
      x: dp.date,
      y: dp.estimated1RM,
    }));
  }, [dataPoints]);

  const xAxisLabels = useMemo<XAxisLabel[]>(() => {
    return getXAxisLabels(chartData, (x) =>
      new Date(x).toLocaleDateString(locale, { month: 'short', day: 'numeric' })
    );
  }, [chartData, locale]);

  const yDomain = useMemo(() => getPaddedYDomain(chartData), [chartData]);

  const xDomain = useMemo(() => getTimeSeriesXDomain(chartData), [chartData]);

  const targetWeightDisplay =
    goal?.targetWeight != null ? formatDisplayWeightKg(locale, units, goal.targetWeight) : '-';

  const baselineDisplay =
    projection?.currentEstimated1RM != null && projection?.deltaFromBaseline != null
      ? formatDisplayWeightKg(
          locale,
          units,
          projection.currentEstimated1RM - projection.deltaFromBaseline
        )
      : '-';

  if (!goal) {
    return null;
  }

  const renderProjectionStatus = () => {
    if (projection?.status === 'achieved') {
      return (
        <SkinBox tone="success" className="rounded-card bg-tint-success p-4">
          <Text
            className="text-center font-bold"
            style={{ color: successInk ?? theme.colors.status.success }}
          >
            {projection.achievedDate
              ? t('exerciseGoals.card.achieved', {
                  date: new Date(projection.achievedDate).toLocaleDateString(locale, {
                    year: 'numeric',
                    month: 'long',
                    day: 'numeric',
                  }),
                })
              : t('exerciseGoals.card.achieved')}
          </Text>
        </SkinBox>
      );
    }

    if (projection?.status === 'ready_to_achieve') {
      return (
        <SkinBox tone="info" className="rounded-card bg-tint-primary p-4">
          <Text
            className="text-center text-sm font-medium"
            style={{ color: infoInk ?? theme.colors.accent.primary }}
          >
            {t('exerciseGoals.card.readyToAchieve')}
          </Text>
        </SkinBox>
      );
    }

    if (projection?.status === 'stalling') {
      return (
        <SkinBox tone="warning" className="rounded-card bg-tint-warning p-4">
          <Text
            className="text-center text-sm font-medium"
            style={{ color: warningInk ?? theme.colors.status.warning }}
          >
            {t('exerciseGoals.card.stalling')}
          </Text>
        </SkinBox>
      );
    }

    if (projection?.status === 'declining') {
      return (
        <SkinBox tone="error" className="rounded-card bg-tint-error p-4">
          <Text
            className="text-center text-sm font-medium"
            style={{ color: errorInk ?? theme.colors.status.error }}
          >
            {t('exerciseGoals.card.declining')}
          </Text>
        </SkinBox>
      );
    }

    if (projection?.status === 'insufficient_data') {
      return (
        <Text className="text-center text-sm italic text-text-tertiary">
          {t('exerciseGoals.card.insufficientData')}
        </Text>
      );
    }

    if (projection?.status === 'no_history') {
      return (
        <Text className="text-center text-sm italic text-text-tertiary">
          {t('exerciseGoals.card.noHistory')}
        </Text>
      );
    }

    if (projection?.projectedWeeks && projection?.projectedDate) {
      return (
        <SkinBox tone="info" className="rounded-card bg-tint-primary p-4">
          <Text className="text-sm font-semibold text-accent-primary">
            {t('exerciseGoals.card.projectedDate', {
              weeks: Math.ceil(projection.projectedWeeks),
              date: projection.projectedDate.toLocaleDateString(locale, {
                month: 'short',
                year: 'numeric',
              }),
            })}
          </Text>
        </SkinBox>
      );
    }

    return null;
  };

  const render1RMContent = () => {
    return (
      <View className="gap-5">
        <GenericCard variant="flat">
          <View className="p-4">
            <View className="mb-4 flex-row flex-wrap gap-3">
              <SkinBox
                nested
                className="min-w-[45%] flex-1 rounded-control p-3"
                style={{ backgroundColor: theme.colors.background.tint }}
              >
                <Text className="text-xs font-semibold text-text-tertiary">
                  {t('exerciseGoals.card.target')}
                </Text>
                <Text className="mt-1 text-lg font-semibold text-text-primary">
                  {targetWeightDisplay} {t(weightUnitKey)}
                </Text>
              </SkinBox>

              <SkinBox
                nested
                className="min-w-[45%] flex-1 rounded-control p-3"
                style={{ backgroundColor: theme.colors.background.tint }}
              >
                <Text className="text-xs font-semibold text-text-tertiary">
                  {t('exerciseGoals.card.currentEstimate')}
                </Text>
                <Text className="mt-1 text-lg font-semibold text-text-primary">
                  {projection
                    ? `${formatDisplayWeightKg(locale, units, projection.currentEstimated1RM)} ${t(weightUnitKey)}`
                    : `— ${t(weightUnitKey)}`}
                </Text>
              </SkinBox>

              <SkinBox
                nested
                className="min-w-[45%] flex-1 rounded-control p-3"
                style={{ backgroundColor: theme.colors.background.tint }}
              >
                <Text className="text-xs font-semibold text-text-tertiary">
                  {t('exerciseGoals.detail.progress')}
                </Text>
                <Text className="mt-1 text-lg font-semibold text-accent-primary">
                  {projection ? `${formatRoundedDecimal(projection.progressPercent, 2)}%` : '—'}
                </Text>
              </SkinBox>

              <SkinBox
                nested
                className="min-w-[45%] flex-1 rounded-control p-3"
                style={{ backgroundColor: theme.colors.background.tint }}
              >
                <Text className="text-xs font-semibold text-text-tertiary">
                  {t('exerciseGoals.detail.baseline')}
                </Text>
                <Text className="mt-1 text-lg font-semibold text-text-primary">
                  {baselineDisplay} {t(weightUnitKey)}
                </Text>
              </SkinBox>
            </View>

            <View className="mb-1 flex-row justify-between">
              <Text className="text-xs text-text-secondary">
                {t('exerciseGoals.detail.achievement')}
              </Text>
              <Text className="text-xs font-semibold text-text-primary">
                {projection ? `${formatRoundedDecimal(projection.progressPercent, 2)}%` : '—'}
              </Text>
            </View>
            <View className="h-2.5 w-full overflow-hidden rounded-full bg-bg-tint">
              <View
                className="h-full bg-accent-primary"
                style={{
                  width: `${projection ? Math.min(100, Math.max(0, projection.progressPercent)) : 0}%`,
                }}
              />
            </View>
          </View>
        </GenericCard>

        {chartData.length > 0 ? (
          <GenericCard variant="flat">
            <View className="p-4">
              <Text className="mb-4 text-sm font-semibold text-text-primary">
                {t('exerciseGoals.detail.progressChart')}
              </Text>
              <LineChart
                accessibilityLabel={describeSeries([
                  {
                    values: chartData.map((point) => point.y),
                    format: (value) =>
                      `${formatDisplayWeightKg(locale, units, value)} ${t(weightUnitKey)}`,
                  },
                ])}
                data={chartData}
                height={200}
                chartWidth={xDomain[1] - xDomain[0]}
                chartHeight={150}
                xDomain={xDomain}
                yDomain={yDomain}
                xAxisLabels={xAxisLabels}
                lineColor={theme.colors.accent.primary}
                marginTop={8}
                marginBottom={8}
                tooltipFormatter={(point) =>
                  `${formatDisplayWeightKg(locale, units, point.y)} ${t(weightUnitKey)}`
                }
                yAxisLabels={
                  goal.targetWeight != null
                    ? [
                        {
                          label: `${t('exerciseGoals.card.target')} ${formatDisplayWeightKg(locale, units, goal.targetWeight)}`,
                          yDomainValue: goal.targetWeight,
                        },
                      ]
                    : undefined
                }
              />
            </View>
          </GenericCard>
        ) : null}

        {renderProjectionStatus()}

        {goal.targetDate || goal.notes ? (
          <GenericCard variant="flat">
            <View className="gap-3 p-4">
              {goal.targetDate ? (
                <View className="flex-row justify-between">
                  <Text className="text-xs text-text-tertiary">
                    {t('exerciseGoals.creation.targetDateShort')}
                  </Text>
                  <Text className="text-sm font-medium text-text-primary">
                    {new Date(goal.targetDate).toLocaleDateString(locale, {
                      year: 'numeric',
                      month: 'long',
                      day: 'numeric',
                    })}
                  </Text>
                </View>
              ) : null}
              {goal.notes ? (
                <View>
                  <Text className="mb-1 text-xs text-text-tertiary">
                    {t('exerciseGoals.creation.notes')}
                  </Text>
                  <Text className="text-sm text-text-primary">{goal.notes}</Text>
                </View>
              ) : null}
            </View>
          </GenericCard>
        ) : null}
      </View>
    );
  };

  const renderConsistencyContent = () => {
    return (
      <View className="gap-5">
        <GenericCard variant="flat">
          <View className="p-4">
            <View className="mb-4 flex-row flex-wrap gap-3">
              <SkinBox
                nested
                className="min-w-[45%] flex-1 rounded-control p-3"
                style={{ backgroundColor: theme.colors.background.tint }}
              >
                <Text className="text-xs font-semibold text-text-tertiary">
                  {t('exerciseGoals.creation.sessionsPerWeek')}
                </Text>
                <Text className="mt-1 text-lg font-semibold text-text-primary">
                  {goal.targetSessionsPerWeek ?? '—'}
                </Text>
              </SkinBox>

              <SkinBox
                nested
                className="min-w-[45%] flex-1 rounded-control p-3"
                style={{ backgroundColor: theme.colors.background.tint }}
              >
                <Text className="text-xs font-semibold text-text-tertiary">
                  {t('exerciseGoals.card.sessionsThisWeek', {
                    count: sessionsThisWeek,
                    target: goal.targetSessionsPerWeek ?? 0,
                  })}
                </Text>
                <Text className="mt-1 text-lg font-semibold text-text-primary">
                  {sessionsThisWeek}
                </Text>
              </SkinBox>
            </View>
          </View>
        </GenericCard>

        {goal.targetDate || goal.notes ? (
          <GenericCard variant="flat">
            <View className="gap-3 p-4">
              {goal.targetDate ? (
                <View className="flex-row justify-between">
                  <Text className="text-xs text-text-tertiary">
                    {t('exerciseGoals.creation.targetDateShort')}
                  </Text>
                  <Text className="text-sm font-medium text-text-primary">
                    {new Date(goal.targetDate).toLocaleDateString(locale, {
                      year: 'numeric',
                      month: 'long',
                      day: 'numeric',
                    })}
                  </Text>
                </View>
              ) : null}
              {goal.notes ? (
                <View>
                  <Text className="mb-1 text-xs text-text-tertiary">
                    {t('exerciseGoals.creation.notes')}
                  </Text>
                  <Text className="text-sm text-text-primary">{goal.notes}</Text>
                </View>
              ) : null}
            </View>
          </GenericCard>
        ) : null}
      </View>
    );
  };

  return (
    <FullScreenModal
      visible={visible}
      onClose={onClose}
      title={goal.exerciseNameSnapshot ?? t('exerciseGoals.title')}
      subtitle={t(`exerciseGoals.goalTypes.${goal.goalType}`)}
      headerRight={
        onDelete ? (
          <Button
            label={t('common.delete')}
            icon={Trash2}
            iconPosition="left"
            variant="discard"
            size="sm"
            onPress={onDelete}
          />
        ) : undefined
      }
    >
      <ScrollView className="flex-1" showsVerticalScrollIndicator={false}>
        <View className="p-4 pb-32">
          {goal.goalType === '1rm' ? render1RMContent() : renderConsistencyContent()}
        </View>
      </ScrollView>
      {children}
    </FullScreenModal>
  );
}
