import { Chip } from 'platework/src/components/Chip';
import { GenericCard } from 'platework/src/components/GenericCard';
import { StatStrip } from 'platework/src/components/StatStrip';
import { PlatedBandCard } from 'platework/src/skin/PlatedBandCard';
import { PlatedList } from 'platework/src/skin/PlatedList';
import { isPlated, listCardTones } from 'platework/src/theme/skin';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { HealthDisclaimer } from '@/components/HealthDisclaimer';
import { FullScreenModal } from '@/components/modals/FullScreenModal';
import { BalanceRow } from '@/components/progress/balance/BalanceRow';
import { BalanceSection } from '@/components/progress/balance/BalanceSection';
import { TRAINING_BALANCE_GROUP_KEYS } from '@/components/progress/trainingBalanceCopy';
import { TrainingSummaryFlat } from '@/components/progress/TrainingBalanceFlat';
import { platedTrainingRows } from '@/components/progress/TrainingBalancePlated';
import { TrainingPartRows, useActivityItems } from '@/components/progress/TrainingBalanceShared';
import { SETTINGS } from '@/constants/settingDefinitions';
import { SettingsService } from '@/database/services/SettingsService';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useTheme } from '@/hooks/useTheme';
import { inBackground } from '@/utils/inBackground';
import { trainingRules } from '@/utils/rules/training';
import { MAX_EXCLUDED_GROUPS, toggleExcludedGroup } from '@/utils/trainingBalance/muscleGroups';
import {
  TRAINING_BALANCE_GROUPS,
  type TrainingBalanceActivity,
  type TrainingBalanceGroup,
  type TrainingBalanceGroupResult,
  type TrainingBalanceSummary,
} from '@/utils/trainingBalance/types';

type DetailedSummary = Extract<TrainingBalanceSummary, { status: 'scored' | 'building' }>;

type TrainingBalanceDetailModalProps = {
  visible: boolean;
  onClose: () => void;
  summary: DetailedSummary;
  excludedGroups: readonly TrainingBalanceGroup[];
};

function SummarySection({ summary }: { summary: DetailedSummary }) {
  const { t } = useTranslation();
  const { skin } = useTheme();

  if (!isPlated(skin)) {
    return (
      <GenericCard variant="flat">
        <View className="p-4">
          <TrainingSummaryFlat summary={summary} withParts={false} />
        </View>
      </GenericCard>
    );
  }

  const rows = platedTrainingRows(summary, false);

  return summary.status === 'scored' ? (
    <PlatedList plateTone={listCardTones(0).plateTone}>{rows}</PlatedList>
  ) : (
    <PlatedBandCard {...listCardTones(0)} title={t('trainingBalance.title')} ruled>
      {rows}
    </PlatedBandCard>
  );
}

function GroupRow({ entry }: { entry: TrainingBalanceGroupResult }) {
  const { t } = useTranslation();
  const { formatRoundedDecimal } = useFormatAppNumber();
  const sets = Math.round(entry.weeklySets * 10) / 10;

  return (
    <BalanceRow
      label={t(TRAINING_BALANCE_GROUP_KEYS[entry.group])}
      pointsText={t('muscleLoad.weekly.setCount', {
        count: sets,
        value: formatRoundedDecimal(sets, 1),
      })}
      fillPercent={entry.setsCredit * 100}
    />
  );
}

function ActivitySection({ activity }: { activity: TrainingBalanceActivity }) {
  const { t } = useTranslation();
  const { formatInteger } = useFormatAppNumber();
  const items = useActivityItems(activity);

  return (
    <BalanceSection
      title={t('trainingBalance.parts.activity')}
      toneIndex={3}
      flatClassName="gap-3 p-4"
      rows={[
        <View key="activity" className="gap-3">
          <StatStrip items={items} />
          <Text className="text-xs leading-relaxed text-text-secondary">
            {t('trainingBalance.activity.guideline', {
              minutes: formatInteger(trainingRules.trainingBalance.activity.weeklyMinutes),
            })}
          </Text>
        </View>,
      ]}
    />
  );
}

function MuscleChips({ excludedGroups }: { excludedGroups: readonly TrainingBalanceGroup[] }) {
  const { t } = useTranslation();
  const atLimit = excludedGroups.length >= MAX_EXCLUDED_GROUPS;

  return (
    <View className="flex-row flex-wrap gap-2">
      {TRAINING_BALANCE_GROUPS.map((group) => {
        const counted = !excludedGroups.includes(group);

        return (
          <Chip
            key={group}
            checkmark
            role="checkbox"
            label={t(TRAINING_BALANCE_GROUP_KEYS[group])}
            selected={counted}
            disabled={atLimit ? counted : false}
            testID={`training-balance-muscle-${group}`}
            onPress={() =>
              inBackground(
                SettingsService.update(SETTINGS.trainingBalanceExcludedGroups, (current) =>
                  toggleExcludedGroup(current, group)
                ),
                'TrainingBalanceDetailModal.toggleGroup'
              )
            }
          />
        );
      })}
    </View>
  );
}

export function TrainingBalanceDetailModal({
  visible,
  onClose,
  summary,
  excludedGroups,
}: TrainingBalanceDetailModalProps) {
  const { t } = useTranslation();
  const { formatInteger } = useFormatAppNumber();
  const rules = trainingRules.trainingBalance;
  const minIncluded = rules.minIncludedGroups;

  return (
    <FullScreenModal
      visible={visible}
      onClose={onClose}
      title={t('trainingBalance.title')}
      subtitle={t('trainingBalance.detailsSubtitle')}
    >
      <View className="gap-5 px-4 pb-8 pt-2">
        <SummarySection summary={summary} />

        {summary.status === 'scored' ? (
          <BalanceSection
            title={t('trainingBalance.parts.heading')}
            toneIndex={1}
            rows={[<TrainingPartRows key="parts" summary={summary} compact={false} />]}
          />
        ) : null}

        <BalanceSection
          title={t('trainingBalance.detail.setsHeading')}
          toneIndex={2}
          flatClassName="gap-3 p-4"
          flatRowsClassName="gap-2.5"
          rows={summary.groups.map((entry) => (
            <GroupRow key={entry.group} entry={entry} />
          ))}
        />

        {summary.activity ? <ActivitySection activity={summary.activity} /> : null}

        <BalanceSection
          title={t('trainingBalance.detail.musclesHeading')}
          toneIndex={1}
          flatClassName="gap-3 p-4"
          rows={[
            <View key="muscles" className="gap-3">
              <Text className="text-xs leading-relaxed text-text-secondary">
                {t('trainingBalance.detail.musclesHint', { count: minIncluded })}
              </Text>
              <MuscleChips excludedGroups={excludedGroups} />
            </View>,
          ]}
        />

        <BalanceSection
          title={t('trainingBalance.detail.howItWorksTitle')}
          toneIndex={0}
          flatClassName="gap-2 p-4"
          rows={[
            <View key="about" className="gap-2">
              <Text className="text-xs leading-relaxed text-text-secondary">
                {t('trainingBalance.detail.howItWorks', {
                  spreadPoints: formatInteger(rules.spread.points),
                  setsPoints: formatInteger(rules.sets.points),
                  setTarget: formatInteger(summary.weeklySetsTarget),
                  liftsPoints: formatInteger(rules.lifts.points),
                  bonusPoints: formatInteger(rules.activity.bonusPoints),
                })}
              </Text>
              <Text className="text-xs leading-relaxed text-text-secondary">
                {t('trainingBalance.detail.howItWorksProfile', {
                  beginner: formatInteger(rules.sets.fullWeeklySets.beginner),
                  intermediate: formatInteger(rules.sets.fullWeeklySets.intermediate),
                  advanced: formatInteger(rules.sets.fullWeeklySets.advanced),
                  dip: formatInteger(Math.round((1 - rules.lifts.fullRatio) * 100)),
                  cutDip: formatInteger(
                    Math.round((1 - rules.lifts.fullRatio + rules.lifts.cutAllowance) * 100)
                  ),
                })}
              </Text>
              <Text className="text-xs leading-relaxed text-text-secondary">
                {t('trainingBalance.detail.howItWorksWeeks')}
              </Text>
              <Text className="text-xs leading-relaxed text-text-secondary">
                {t('trainingBalance.detail.howItWorksOwnMarks')}
              </Text>
              <Text className="text-xs text-text-tertiary">
                {t('trainingBalance.detail.hideHint')}
              </Text>
            </View>,
          ]}
        />

        <HealthDisclaimer />
      </View>
    </FullScreenModal>
  );
}
