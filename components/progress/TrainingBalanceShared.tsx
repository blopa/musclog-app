import { StatStrip, type StatStripItem } from 'platework/src/components/StatStrip';
import { useDisplayFont } from 'platework/src/hooks/useDisplayFont';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { BalanceRow } from '@/components/progress/balance/BalanceRow';
import {
  TRAINING_BALANCE_GROUP_KEYS,
  TRAINING_BALANCE_PART_KEYS,
  wellCoveredGroups,
} from '@/components/progress/trainingBalanceCopy';
import type { BuildingTrainingSummary } from '@/components/progress/trainingSummaryBlocks';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useSettings } from '@/hooks/useSettings';
import { formatDistance } from '@/utils/cardioFormat';
import { trainingRules } from '@/utils/rules/training';
import type {
  TrainingBalanceActivity,
  TrainingBalanceGroup,
  TrainingBalanceGroupResult,
  TrainingBalancePart,
  TrainingBalanceScored,
  TrainingBalanceSuggestion,
} from '@/utils/trainingBalance/types';

const percentOf = (value: number, max: number) => (max > 0 ? (value / max) * 100 : 0);

function useTrainingGroupList() {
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

export function useSuggestionText(
  suggestion: TrainingBalanceSuggestion,
  weeklySetsTarget: number
): string {
  const { t } = useTranslation();
  const { formatInteger } = useFormatAppNumber();

  if (suggestion.kind === 'lifts') {
    return t('trainingBalance.suggestions.lifts');
  }

  const options = {
    muscle: t(TRAINING_BALANCE_GROUP_KEYS[suggestion.group]),
    target: formatInteger(weeklySetsTarget),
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

function usePartDetail(weeklySetsTarget: number) {
  const { t } = useTranslation();
  const { formatInteger } = useFormatAppNumber();

  return (part: TrainingBalancePart) => {
    switch (part.id) {
      case 'spread':
        return t('trainingBalance.spreadDetail');
      case 'sets':
        return t('trainingBalance.setsDetail', { target: formatInteger(weeklySetsTarget) });

      case 'lifts': {
        if (!part.known) {
          return t('trainingBalance.liftsUnknown');
        }

        const options = {
          holding: formatInteger(part.holding),
          compared: formatInteger(part.compared),
        };

        return part.easedForCut
          ? t('trainingBalance.liftsDetailCut', options)
          : t('trainingBalance.liftsDetail', options);
      }
    }
  };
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
  const partDetail = usePartDetail(summary.weeklySetsTarget);
  const { activity, bonusPoints } = summary;

  return (
    <>
      {summary.parts.map((part) => (
        <BalanceRow
          key={part.id}
          compact={compact}
          label={t(TRAINING_BALANCE_PART_KEYS[part.id])}
          known={part.known}
          pointsText={
            part.known
              ? t('trainingBalance.pointsPair', {
                  earned: formatInteger(Math.round(part.earnedPoints)),
                  max: formatInteger(part.maxPoints),
                })
              : t('trainingBalance.notKnownYet')
          }
          fillPercent={part.known ? percentOf(part.earnedPoints, part.maxPoints) : 0}
          coverageLine={compact ? null : partDetail(part)}
        />
      ))}
      {activity ? (
        <BalanceRow
          compact={compact}
          label={t('trainingBalance.parts.activity')}
          pointsText={t('trainingBalance.bonusPoints', {
            points: formatInteger(Math.round(bonusPoints)),
          })}
          fillPercent={percentOf(bonusPoints, trainingRules.trainingBalance.activity.bonusPoints)}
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

export function TrainingBuildingBody({ summary }: { summary: BuildingTrainingSummary }) {
  const { t } = useTranslation();
  const displayFont = useDisplayFont();
  const { formatInteger } = useFormatAppNumber();
  const listGroups = useTrainingGroupList();
  const { minSessions, minTrainedWeeks } = trainingRules.trainingBalance;
  const trained = summary.groups.filter((entry) => entry.totalSets > 0).map((entry) => entry.group);
  const progressRow = (label: string, value: number, needed: number) => (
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
    <View className="gap-3">
      <View className="gap-1">
        <Text className="pr-1 text-base font-semibold text-text-primary" style={displayFont}>
          {t('trainingBalance.building.title')}
        </Text>
        <Text className="text-xs leading-relaxed text-text-secondary">
          {t('trainingBalance.building.body')}
        </Text>
      </View>
      <View className="gap-2.5">
        {progressRow(t('trainingBalance.building.sessions'), summary.sessions, minSessions)}
        {progressRow(t('trainingBalance.building.weeks'), summary.trainedWeeks, minTrainedWeeks)}
      </View>
      {trained.length > 0 ? (
        <Text className="text-xs text-text-secondary">
          {t('trainingBalance.building.trained', { muscles: listGroups(trained) })}
        </Text>
      ) : null}
      {summary.activity ? (
        <Text className="text-xs text-text-tertiary">
          {t('trainingBalance.activityDetail', {
            minutes: formatInteger(Math.round(summary.activity.weeklyMinutes)),
          })}
        </Text>
      ) : null}
    </View>
  );
}

export function TrainingActivityBody({ activity }: { activity: TrainingBalanceActivity }) {
  const { t } = useTranslation();
  const { formatInteger, locale } = useFormatAppNumber();
  const { units } = useSettings();
  const items: StatStripItem[] = [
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

  return (
    <View className="gap-3">
      <StatStrip items={items} />
      <Text className="text-xs leading-relaxed text-text-secondary">
        {t('trainingBalance.activity.guideline', {
          minutes: formatInteger(trainingRules.trainingBalance.activity.weeklyMinutes),
        })}
      </Text>
    </View>
  );
}
