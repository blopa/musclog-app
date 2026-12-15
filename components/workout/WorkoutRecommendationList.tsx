import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { PlatedBandCard } from '@/components/skin/PlatedBandCard';
import { SkinBox } from '@/components/skin/SkinBox';
import { SkinTag } from '@/components/theme/SkinTag';
import type { TemplateRecommendation } from '@/database/services/WorkoutProgressionService';
import { useExerciseUserSettings } from '@/hooks/useExerciseUserSettings';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useTheme } from '@/hooks/useTheme';
import { formatDisplayWeightKg } from '@/utils/formatDisplayWeight';
import { counterpartAt } from '@/utils/progressionRules';
import { isPlated, LIST_CARD_TONES } from '@/utils/skin';
import { getWeightUnitI18nKey } from '@/utils/units';

import { GuidanceBadgeLine } from './session/GuidanceSummary';
import { useAdjustmentMessage } from './useAdjustmentMessage';

const holdsLastTime = (row: TemplateRecommendation) =>
  !row.changes.length && !row.rule && row.status !== 'learning';

function fallbackHintKey(row: TemplateRecommendation) {
  if (row.rule) {
    return 'progression.followRule';
  }

  return row.status === 'learning' ? 'progression.learningHint' : null;
}

function RecommendationRow({ row, index }: { row: TemplateRecommendation; index: number }) {
  const { t } = useTranslation();
  const { skin } = useTheme();
  const { unitsFor } = useExerciseUserSettings();
  const { locale, formatInteger } = useFormatAppNumber();
  const units = unitsFor(row.exercise.id);
  const message = useAdjustmentMessage(row.changes[0]?.adjustment, units);
  const changed = new Set(row.changes.map((change) => change.setId));
  const weightUnit = t(getWeightUnitI18nKey(units));
  const load = (weightKg: number, reps: number) =>
    `${formatDisplayWeightKg(locale, units, weightKg)} ${weightUnit} × ${formatInteger(reps, { useGrouping: false })}`;
  const previous = row.sets
    .map((_, index) => counterpartAt(row.previous?.sets ?? [], index))
    .filter((set): set is NonNullable<typeof set> => set != null);
  const hintKey = fallbackHintKey(row);
  const hint = message ?? (hintKey ? t(hintKey) : null);

  const lastTime = previous.length ? (
    <Text className="text-xs text-text-secondary" numberOfLines={2}>
      {t('trainingFlow.lastTimeList', {
        sets: previous
          .map((set) => load(set.weightKg, set.reps))
          .reduce((first, second) => t('common.joinDot', { first, second })),
      })}
    </Text>
  ) : null;
  const footnotes = (
    <>
      {lastTime}
      {hint ? <Text className="text-sm leading-5 text-text-secondary">{hint}</Text> : null}
    </>
  );

  if (isPlated(skin)) {
    const tone = LIST_CARD_TONES[index % LIST_CARD_TONES.length];

    return (
      <PlatedBandCard tone={tone} plateTone={tone} title={row.exercise.name ?? ''}>
        <View className="gap-3 p-3">
          <View className="flex-row">
            <GuidanceBadgeLine state={row.status} rule={row.rule} />
          </View>
          <View className="flex-row flex-wrap items-center gap-2">
            {row.sets.map((set) => (
              <SkinTag
                key={set.id}
                label={load(set.weight, set.reps)}
                tone={changed.has(set.id) ? 'primary' : 'neutral'}
                textClassName="pr-1 text-sm font-semibold tabular-nums text-text-primary"
              />
            ))}
          </View>
          {footnotes}
        </View>
      </PlatedBandCard>
    );
  }

  return (
    <SkinBox className="gap-2.5 rounded-control border border-border-light bg-bg-primary p-3">
      <View className="gap-1.5">
        <Text className="text-base font-semibold text-text-primary" numberOfLines={2}>
          {row.exercise.name}
        </Text>
        <GuidanceBadgeLine state={row.status} rule={row.rule} />
      </View>
      <View className="flex-row flex-wrap items-center gap-1.5">
        {row.sets.map((set) => (
          <View
            key={set.id}
            className={`rounded-control px-2.5 py-1.5 ${changed.has(set.id) ? 'bg-accent-primary/10' : 'bg-bg-tint'}`}
          >
            <Text
              className={`text-sm font-semibold ${changed.has(set.id) ? 'text-accent-primary' : 'text-text-primary'}`}
            >
              {load(set.weight, set.reps)}
            </Text>
          </View>
        ))}
      </View>
      {footnotes}
    </SkinBox>
  );
}

export function WorkoutRecommendationList({
  recommendations,
}: {
  recommendations: TemplateRecommendation[];
}) {
  const { t } = useTranslation();
  return (
    <View className="gap-3" testID="workout-recommendations">
      {recommendations.some(holdsLastTime) ? (
        <Text className="text-sm leading-5 text-text-secondary" testID="recommendations-hold-hint">
          {t('progression.holdHintList')}
        </Text>
      ) : null}
      {recommendations.map((row, index) => (
        <RecommendationRow key={row.templateExerciseId} row={row} index={index} />
      ))}
    </View>
  );
}
