import type { StatStripItem } from 'platework/src/components/StatStrip';
import { useTranslation } from 'react-i18next';

import { BalanceRow } from '@/components/progress/balance/BalanceRow';
import {
  TRAINING_BALANCE_GROUP_KEYS,
  wellCoveredGroups,
} from '@/components/progress/trainingBalanceCopy';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useSettings } from '@/hooks/useSettings';
import { formatDistance } from '@/utils/cardioFormat';
import { trainingRules } from '@/utils/rules/training';
import type {
  TrainingBalanceActivity,
  TrainingBalanceGroup,
  TrainingBalanceGroupResult,
  TrainingBalanceScored,
} from '@/utils/trainingBalance/types';

const percentOf = (value: number, max: number) => (max > 0 ? (value / max) * 100 : 0);

export function useTrainingGroupList() {
  const { t } = useTranslation();

  return (groups: readonly TrainingBalanceGroup[]) =>
    groups.map((group) => t(TRAINING_BALANCE_GROUP_KEYS[group])).join(', ');
}

export function useCoveredText(groups: readonly TrainingBalanceGroupResult[]): string | null {
  const { t } = useTranslation();
  const listGroups = useTrainingGroupList();
  const covered = wellCoveredGroups(groups);

  if (covered.length === 0) {
    return null;
  }

  return covered.length === groups.length
    ? t('trainingBalance.coveredAll')
    : t('trainingBalance.covered', { muscles: listGroups(covered) });
}

export function useSuggestionText(summary: TrainingBalanceScored): string | null {
  const { t } = useTranslation();
  const { formatInteger } = useFormatAppNumber();
  const { suggestion } = summary;

  if (!suggestion) {
    return null;
  }

  if (suggestion.kind === 'lifts') {
    return t('trainingBalance.suggestions.lifts');
  }

  const options = {
    muscle: t(TRAINING_BALANCE_GROUP_KEYS[suggestion.group]),
    target: formatInteger(summary.weeklySetsTarget),
  };

  switch (suggestion.kind) {
    case 'missing':
      return t('trainingBalance.suggestions.missing', options);
    case 'less':
      return t('trainingBalance.suggestions.less', options);
    case 'sets':
      return t('trainingBalance.suggestions.sets', options);
  }
}

export function TrainingPartRows({
  summary,
  compact = true,
}: {
  summary: TrainingBalanceScored;
  compact?: boolean;
}) {
  const { t } = useTranslation();
  const { formatInteger } = useFormatAppNumber();
  const rules = trainingRules.trainingBalance;
  const { lifts, activity } = summary;
  const pointsText = (earned: number, max: number) =>
    t('trainingBalance.pointsPair', {
      earned: formatInteger(Math.round(earned)),
      max: formatInteger(max),
    });
  const liftsText = () => {
    if (!lifts.known) {
      return t('trainingBalance.liftsUnknown');
    }

    const options = {
      holding: formatInteger(lifts.holding),
      compared: formatInteger(lifts.compared),
    };

    return lifts.easedForCut
      ? t('trainingBalance.liftsDetailCut', options)
      : t('trainingBalance.liftsDetail', options);
  };

  return (
    <>
      <BalanceRow
        compact={compact}
        label={t('trainingBalance.parts.spread')}
        pointsText={pointsText(summary.spreadPoints, rules.spread.points)}
        fillPercent={percentOf(summary.spreadPoints, rules.spread.points)}
        coverageLine={compact ? null : t('trainingBalance.spreadDetail')}
      />
      <BalanceRow
        compact={compact}
        label={t('trainingBalance.parts.sets')}
        pointsText={pointsText(summary.setsPoints, rules.sets.points)}
        fillPercent={percentOf(summary.setsPoints, rules.sets.points)}
        coverageLine={
          compact
            ? null
            : t('trainingBalance.setsDetail', {
                target: formatInteger(summary.weeklySetsTarget),
              })
        }
      />
      <BalanceRow
        compact={compact}
        label={t('trainingBalance.parts.lifts')}
        known={lifts.known}
        pointsText={
          lifts.known
            ? pointsText(lifts.points, rules.lifts.points)
            : t('trainingBalance.notKnownYet')
        }
        fillPercent={lifts.known ? percentOf(lifts.points, rules.lifts.points) : 0}
        coverageLine={compact ? null : liftsText()}
      />
      {activity ? (
        <BalanceRow
          compact={compact}
          label={t('trainingBalance.parts.activity')}
          pointsText={t('trainingBalance.bonusPoints', {
            points: formatInteger(Math.round(summary.bonusPoints)),
          })}
          fillPercent={percentOf(summary.bonusPoints, rules.activity.bonusPoints)}
          coverageLine={
            compact
              ? null
              : t('trainingBalance.activityDetail', {
                  minutes: formatInteger(Math.round(activity.weeklyMinutes)),
                })
          }
        />
      ) : null}
    </>
  );
}

export function TrainingBuildingRows({
  sessions,
  trainedWeeks,
}: {
  sessions: number;
  trainedWeeks: number;
}) {
  const { t } = useTranslation();
  const { formatInteger } = useFormatAppNumber();
  const { minSessions, minTrainedWeeks } = trainingRules.trainingBalance;
  const row = (label: string, value: number, needed: number) => (
    <BalanceRow
      label={label}
      pointsText={t('trainingBalance.pointsPair', {
        earned: formatInteger(Math.min(value, needed)),
        max: formatInteger(needed),
      })}
      fillPercent={percentOf(Math.min(value, needed), needed)}
    />
  );

  return (
    <>
      {row(t('trainingBalance.building.sessions'), sessions, minSessions)}
      {row(t('trainingBalance.building.weeks'), trainedWeeks, minTrainedWeeks)}
    </>
  );
}

export function useTrainedSoFarText(groups: readonly TrainingBalanceGroupResult[]): string | null {
  const { t } = useTranslation();
  const listGroups = useTrainingGroupList();
  const trained = groups.filter((entry) => entry.totalSets > 0).map((entry) => entry.group);

  return trained.length
    ? t('trainingBalance.building.trained', { muscles: listGroups(trained) })
    : null;
}

export function useActivityItems(activity: TrainingBalanceActivity): StatStripItem[] {
  const { t } = useTranslation();
  const { formatInteger, locale } = useFormatAppNumber();
  const { units } = useSettings();

  return [
    {
      key: 'activity-minutes',
      value: formatInteger(Math.round(activity.weeklyMinutes)),
      label: t('trainingBalance.activity.minutes'),
    },
    {
      key: 'activity-days',
      value: formatInteger(activity.days),
      label: t('trainingBalance.activity.days'),
    },
    ...(activity.distanceM > 0
      ? [
          {
            key: 'activity-distance',
            value: formatDistance(locale, activity.distanceM, units),
            label: t('trainingBalance.activity.distance'),
          },
        ]
      : []),
  ];
}
