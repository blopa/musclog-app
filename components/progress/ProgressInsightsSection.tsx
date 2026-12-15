import React from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { GenericCard } from '@/components/cards/GenericCard';
import { FlexRules } from '@/components/skin/FlexRules';
import { PlatedHeadingTag } from '@/components/skin/PlatedHeadingTag';
import { PlatedStatTile } from '@/components/skin/PlatedStatTile';
import { ProgressInsights } from '@/database/services/ProgressService';
import { useEnergyUnit } from '@/hooks/useEnergyUnit';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useTheme } from '@/hooks/useTheme';
import { isPlated, LIST_CARD_TONES, type ToneName } from '@/utils/skin';

type PlatedTile = { label: string; value: string; detail?: string; tone: ToneName };

function PlatedTileGroup({
  title,
  subtitle,
  rows,
}: {
  title?: string;
  subtitle?: string;
  rows: PlatedTile[][];
}) {
  return (
    <View className="gap-3">
      {title ? (
        <View className="gap-2">
          <PlatedHeadingTag label={title} />
          {subtitle ? <Text className="text-xs text-text-secondary">{subtitle}</Text> : null}
        </View>
      ) : null}
      {rows.map((tiles) => (
        <FlexRules key={tiles.map((tile) => tile.label).join()} mode="strict">
          <View className="flex-row gap-3">
            {tiles.map((tile) => (
              <PlatedStatTile key={tile.label} centered {...tile} />
            ))}
          </View>
        </FlexRules>
      ))}
    </View>
  );
}

interface ProgressInsightsSectionProps {
  insights: ProgressInsights;
}

export function ProgressInsightsSection({ insights }: ProgressInsightsSectionProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const { formatDecimal } = useFormatAppNumber();
  const { formatEnergy, unitLabel } = useEnergyUnit();

  const renderStat = (label: string, value: string, colorClass: string, unit?: string) => (
    <View className="flex-1 items-center justify-center p-2">
      <Text className="text-center text-xs text-text-tertiary">{label}</Text>
      <View className="flex-row flex-wrap items-baseline justify-center">
        <Text className={`text-lg font-semibold tabular-nums ${colorClass}`}>{value}</Text>
        {unit ? <Text className="ml-1 text-xs font-medium text-text-tertiary">{unit}</Text> : null}
      </View>
    </View>
  );

  const hasEmpiricalTdee = insights.empiricalTdee != null && insights.empiricalTdee !== 0;
  const hasWeightChange = insights.weightChangeWeekly != null && insights.weightChangeWeekly !== 0;
  const hasFatMassChange = insights.fatMassChange != null && insights.fatMassChange !== 0;
  const hasLeanMassChange =
    insights.leanBodyMassChange != null && insights.leanBodyMassChange !== 0;
  const hasAnyWeeklyChange = hasWeightChange || hasFatMassChange || hasLeanMassChange;

  const avg = insights.averageIntake;

  const signed = (value: number) => `${value > 0 ? '+' : ''}${formatDecimal(value, 2)}`;

  if (isPlated(theme.skin)) {
    const grams = (value: number) => `${formatDecimal(value, 1)} ${t('common.units.g')}`;
    const changes: PlatedTile[] = [];
    if (hasWeightChange) {
      changes.push({
        label: t('progress.weeklyWeightChange'),
        value: signed(insights.weightChangeWeekly),
        tone: 'yellow',
      });
    }

    if (hasFatMassChange) {
      changes.push({
        label: t('progress.fatMassChange'),
        value: signed(insights.fatMassChange!),
        tone: 'orange',
      });
    }

    if (hasLeanMassChange) {
      changes.push({
        label: t('progress.leanMassChange'),
        value: signed(insights.leanBodyMassChange!),
        tone: 'primary',
      });
    }

    return (
      <View className="mb-4 gap-6">
        {avg ? (
          <PlatedTileGroup
            title={t('progress.averageIntakeTitle')}
            subtitle={t('progress.averageIntakeSubtitle', { count: avg.dayCount })}
            rows={[
              [
                {
                  label: t('progress.nutritionView.calories'),
                  value: `${formatEnergy(avg.calories)} ${unitLabel}`,
                  tone: 'primary',
                },
              ],
              [
                {
                  label: t('progress.averageIntakeProtein'),
                  value: grams(avg.protein),
                  tone: 'lilac',
                },
                { label: t('progress.averageIntakeCarbs'), value: grams(avg.carbs), tone: 'cyan' },
              ],
              [
                { label: t('progress.averageIntakeFat'), value: grams(avg.fat), tone: 'yellow' },
                {
                  label: t('progress.averageIntakeFiber'),
                  value: grams(avg.fiber),
                  tone: 'orange',
                },
              ],
            ]}
          />
        ) : null}
        <PlatedTileGroup
          title={t('progress.metabolicSummary')}
          rows={[
            [
              ...(hasEmpiricalTdee
                ? [
                    {
                      label: t('progress.empiricalTdee'),
                      value: formatEnergy(insights.empiricalTdee!),
                      detail: t('progress.basedOnRecentActivity'),
                      tone: 'pink' as const,
                    },
                  ]
                : []),
              {
                label: t('progress.statisticalTdee'),
                value: formatEnergy(insights.statisticalTdee),
                detail: t('progress.basedOnActivityLevel'),
                tone: 'cyan' as const,
              },
            ],
          ]}
        />
        {changes.length > 0 ? <PlatedTileGroup rows={[changes]} /> : null}
        {insights.targetWeights.bf5 !== 0 ? (
          <PlatedTileGroup
            title={t('progress.bodyFatGoalWeights')}
            rows={[
              ([5, 10, 15, 20] as const).map((bf, index) => ({
                label: `${bf}%`,
                value: formatDecimal(insights.targetWeights[`bf${bf}`], 1),
                tone: LIST_CARD_TONES[index],
              })),
            ]}
          />
        ) : null}
      </View>
    );
  }

  return (
    <View>
      {avg ? (
        <GenericCard variant="flat" containerStyle={{ marginBottom: 16 }}>
          <View className="p-2">
            <Text className="mb-1 ml-2 mt-2 text-sm font-semibold text-text-primary">
              {t('progress.averageIntakeTitle')}
            </Text>
            <Text className="mb-2 ml-2 text-xs text-text-tertiary">
              {t('progress.averageIntakeSubtitle', { count: avg.dayCount })}
            </Text>
            <View className="border-b border-border-light py-3">
              <Text className="text-center text-xs text-text-tertiary">
                {t('progress.nutritionView.calories')}
              </Text>
              <Text className="text-center text-xl font-semibold tabular-nums text-accent-primary">
                {formatEnergy(avg.calories)} {unitLabel}
              </Text>
            </View>
            <View className="flex-row flex-wrap">
              {renderStat(
                t('progress.averageIntakeProtein'),
                formatDecimal(avg.protein, 1),
                'text-text-primary',
                t('common.units.g')
              )}
              {renderStat(
                t('progress.averageIntakeCarbs'),
                formatDecimal(avg.carbs, 1),
                'text-text-primary',
                t('common.units.g')
              )}
              {renderStat(
                t('progress.averageIntakeFat'),
                formatDecimal(avg.fat, 1),
                'text-text-primary',
                t('common.units.g')
              )}
              {renderStat(
                t('progress.averageIntakeFiber'),
                formatDecimal(avg.fiber, 1),
                'text-text-primary',
                t('common.units.g')
              )}
            </View>
          </View>
        </GenericCard>
      ) : null}

      <GenericCard variant="flat" containerStyle={{ marginBottom: 16 }}>
        <View className="p-2">
          <Text className="mb-2 ml-2 mt-2 text-sm font-semibold text-text-primary">
            {t('progress.metabolicSummary')}
          </Text>
          <View className="flex-row flex-wrap">
            {hasEmpiricalTdee ? (
              <View className="flex-1 items-center justify-center border-r border-border-light p-2">
                <Text className="text-center text-xs text-text-tertiary">
                  {t('progress.empiricalTdee')}
                </Text>
                <Text className="text-lg font-semibold tabular-nums text-accent-primary">
                  {formatEnergy(insights.empiricalTdee)}
                </Text>
                <Text className="text-center text-[10px] text-text-tertiary">
                  {t('progress.basedOnRecentActivity')}
                </Text>
              </View>
            ) : null}
            <View className="flex-1 items-center justify-center p-2">
              <Text className="text-center text-xs text-text-tertiary">
                {t('progress.statisticalTdee')}
              </Text>
              <Text className="text-lg font-semibold tabular-nums text-accent-primary">
                {formatEnergy(insights.statisticalTdee)}
              </Text>
              <Text className="text-center text-[10px] text-text-tertiary">
                {t('progress.basedOnActivityLevel')}
              </Text>
            </View>
          </View>
        </View>
      </GenericCard>

      {hasAnyWeeklyChange ? (
        <GenericCard variant="flat" containerStyle={{ marginBottom: 16 }}>
          <View className="flex-row flex-wrap p-2">
            {hasWeightChange
              ? renderStat(
                  t('progress.weeklyWeightChange'),
                  `${insights.weightChangeWeekly > 0 ? '+' : ''}${formatDecimal(insights.weightChangeWeekly, 2)}`,
                  insights.weightChangeWeekly > 0 ? 'text-status-error' : 'text-status-success'
                )
              : null}
            {hasFatMassChange
              ? renderStat(
                  t('progress.fatMassChange'),
                  `${insights.fatMassChange > 0 ? '+' : ''}${formatDecimal(insights.fatMassChange, 2)}`,
                  insights.fatMassChange > 0 ? 'text-status-error' : 'text-status-success'
                )
              : null}
            {hasLeanMassChange
              ? renderStat(
                  t('progress.leanMassChange'),
                  `${insights.leanBodyMassChange > 0 ? '+' : ''}${formatDecimal(insights.leanBodyMassChange, 2)}`,
                  insights.leanBodyMassChange > 0 ? 'text-status-success' : 'text-status-error'
                )
              : null}
          </View>
        </GenericCard>
      ) : null}

      {insights.targetWeights.bf5 !== 0 ? (
        <GenericCard variant="flat" containerStyle={{ marginBottom: 16 }}>
          <View className="p-2">
            <Text className="mb-2 ml-2 mt-2 text-sm font-semibold text-text-primary">
              {t('progress.bodyFatGoalWeights')}
            </Text>
            <View className="flex-row flex-wrap">
              {[5, 10, 15, 20].map((bf) => (
                <View key={bf} className="flex-1 items-center justify-center p-2">
                  <Text className="text-[10px] text-text-tertiary">{bf}%</Text>
                  <Text className="text-lg font-semibold tabular-nums text-text-primary">
                    {formatDecimal((insights.targetWeights as any)[`bf${bf}`], 1)}
                  </Text>
                </View>
              ))}
            </View>
          </View>
        </GenericCard>
      ) : null}
    </View>
  );
}
