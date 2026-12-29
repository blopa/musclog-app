import type { TFunction } from 'i18next';
import { listCardTone, type ToneName } from 'platework/src/theme/skin';
import { SKIN_BOX_TONES } from 'platework/src/theme/skinBox';

import type { ProgressInsights } from '@/database/services/ProgressService';

export type InsightEmphasis = 'accent' | 'plain' | 'good' | 'bad';

export type InsightFigure = {
  label: string;
  value: string;
  unit?: string;
  detail?: string;
  emphasis: InsightEmphasis;
  tone: ToneName;
};

export type InsightGroup = {
  key: 'intake' | 'expenditure' | 'changes' | 'targets';
  title?: string;
  subtitle?: string;
  headline?: InsightFigure;
  figures: InsightFigure[];
  platedPerRow?: number;
  ruled?: boolean;
  compactLabels?: boolean;
};

type InsightFormatters = {
  t: TFunction;
  formatDecimal: (value: number, decimals: number) => string;
  formatEnergy: (kcal: number) => string;
  unitLabel: string;
  hideIntake: boolean;
};

export function buildProgressInsightGroups(
  insights: ProgressInsights,
  { t, formatDecimal, formatEnergy, unitLabel, hideIntake }: InsightFormatters
): InsightGroup[] {
  const groups: InsightGroup[] = [];
  const average = hideIntake ? null : insights.averageIntake;

  if (average) {
    const macro = (label: string, grams: number, tone: ToneName): InsightFigure => ({
      label,
      value: formatDecimal(grams, 1),
      unit: t('common.units.g'),
      emphasis: 'plain',
      tone,
    });

    groups.push({
      key: 'intake',
      title: t('progress.averageIntakeTitle'),
      subtitle: t('progress.averageIntakeSubtitle', { count: average.dayCount }),
      headline: {
        label: t('progress.nutritionView.calories'),
        value: formatEnergy(average.calories),
        unit: unitLabel,
        emphasis: 'accent',
        tone: 'primary',
      },
      figures: [
        macro(t('progress.averageIntakeProtein'), average.protein, 'lilac'),
        macro(t('progress.averageIntakeCarbs'), average.carbs, 'cyan'),
        macro(t('progress.averageIntakeFat'), average.fat, 'yellow'),
        macro(t('progress.averageIntakeFiber'), average.fiber, 'orange'),
      ],
      platedPerRow: 2,
    });
  }

  const expenditure: InsightFigure[] = [];
  if (insights.statisticalTdee) {
    expenditure.push({
      label: t('progress.statisticalTdee'),
      value: formatEnergy(insights.statisticalTdee),
      detail: t('progress.basedOnActivityLevel'),
      emphasis: 'accent',
      tone: 'cyan',
    });
  }

  if (insights.empiricalTdee) {
    expenditure.unshift({
      label: t('progress.empiricalTdee'),
      value: formatEnergy(insights.empiricalTdee),
      detail: t('progress.basedOnRecentActivity'),
      emphasis: 'accent',
      tone: 'pink',
    });
  }

  if (expenditure.length > 0) {
    groups.push({
      key: 'expenditure',
      title: t('progress.metabolicSummary'),
      figures: expenditure,
      ruled: true,
    });
  }

  const change = (label: string, amount: number, isGood: boolean): InsightFigure => ({
    label,
    value: `${amount > 0 ? '+' : ''}${formatDecimal(amount, 2)}`,
    emphasis: isGood ? 'good' : 'bad',
    tone: isGood ? SKIN_BOX_TONES.success : SKIN_BOX_TONES.error,
  });
  const { weightChangeWeekly, fatMassChange, leanBodyMassChange } = insights;
  const changes: InsightFigure[] = [];
  if (weightChangeWeekly) {
    changes.push(
      change(t('progress.weeklyWeightChange'), weightChangeWeekly, weightChangeWeekly < 0)
    );
  }

  if (fatMassChange) {
    changes.push(change(t('progress.fatMassChange'), fatMassChange, fatMassChange < 0));
  }

  if (leanBodyMassChange) {
    changes.push(change(t('progress.leanMassChange'), leanBodyMassChange, leanBodyMassChange > 0));
  }

  if (changes.length > 0) {
    groups.push({ key: 'changes', figures: changes });
  }

  if (insights.targetWeights.bf5 !== 0) {
    groups.push({
      key: 'targets',
      title: t('progress.bodyFatGoalWeights'),
      figures: ([5, 10, 15, 20] as const).map((bodyFat, index) => ({
        label: `${bodyFat}%`,
        value: formatDecimal(insights.targetWeights[`bf${bodyFat}`], 1),
        emphasis: 'plain',
        tone: listCardTone(index),
      })),
      compactLabels: true,
    });
  }

  return groups;
}
