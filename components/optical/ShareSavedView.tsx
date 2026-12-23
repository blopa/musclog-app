import { useTranslation } from 'react-i18next';
import { Text, useWindowDimensions, View } from 'react-native';

import { FoodInfoCard } from '@/components/cards/FoodInfoCard';
import { GenericCard } from '@/components/cards/GenericCard';
import { LoggyPose, type LoggyPoseName } from '@/components/LoggyPose';
import type { ShareSavedSentence } from '@/components/modals/shareSavedSentence';
import { useDisplayFont } from '@/hooks/useDisplayFont';
import { useFoodMass } from '@/hooks/useFoodMass';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useSettings } from '@/hooks/useSettings';
import { useTheme } from '@/hooks/useTheme';
import { formatLocalCalendarDayNumericIntl, parseLocalCalendarDate } from '@/utils/calendarDate';
import { reviewMealFromShare } from '@/utils/share/mealShareReview';
import type { MusclogShareEnvelope, WorkoutShareSummary } from '@/utils/share/shareEnvelope';
import { isPlated } from '@/utils/skin';

import { mealShareFood } from './mealShareFood';

const POSES: Record<MusclogShareEnvelope['kind'], LoggyPoseName> = {
  food: 'eating',
  meal: 'eating',
  nutritionDay: 'nutrition',
  workout: 'lifting',
  workoutPlan: 'lifting',
};

const LOGGY_HEIGHT = { min: 130, max: 220, windowShare: 0.24 };

type ShareSavedViewProps = {
  envelope: MusclogShareEnvelope;
  sentence: ShareSavedSentence;
};

function SavedWorkoutCard({ summary }: { summary: WorkoutShareSummary }) {
  const { t } = useTranslation();
  const { formatInteger } = useFormatAppNumber();
  const namesRepeatTitle =
    summary.workouts.length === 1 && summary.workouts[0].name === summary.name;

  return (
    <GenericCard variant="raised">
      <View className="gap-3 p-5">
        <Text className="text-xl font-semibold text-text-primary">{summary.name}</Text>
        {summary.workouts.map((workout, index) => (
          <View
            className="flex-row flex-wrap items-baseline justify-between gap-x-3"
            key={`${workout.name}-${index}`}
          >
            {namesRepeatTitle ? null : (
              <Text className="min-w-0 shrink text-base text-text-primary">{workout.name}</Text>
            )}
            <Text className="text-sm tabular-nums text-text-secondary">
              {t('workouts.exerciseCountLabel', {
                count: workout.exerciseCount,
                formattedCount: formatInteger(workout.exerciseCount),
              })}
            </Text>
          </View>
        ))}
      </View>
    </GenericCard>
  );
}

function SavedSummary({ envelope }: { envelope: MusclogShareEnvelope }) {
  const { i18n, t } = useTranslation();
  const { formatMass } = useFoodMass();
  const { intuitiveEatingMode } = useSettings();

  if (envelope.kind === 'workout' || envelope.kind === 'workoutPlan') {
    return <SavedWorkoutCard summary={envelope.summary} />;
  }

  const food = () => {
    switch (envelope.kind) {
      case 'meal':
        return mealShareFood(reviewMealFromShare(envelope), t, formatMass);

      case 'food': {
        const { brand, name, nutrients, nutritionBasis } = envelope.summary;
        const basis = t(
          nutritionBasis === 'per_serving'
            ? 'opticalTransfer.share.foodPerServing'
            : 'opticalTransfer.share.foodPer100g'
        );

        return {
          ...nutrients,
          name,
          category: brand ? t('common.joinDot', { first: brand, second: basis }) : basis,
        };
      }

      case 'nutritionDay': {
        const { dayKey, entries, totals } = envelope.summary;

        return {
          ...totals,
          name: formatLocalCalendarDayNumericIntl(
            parseLocalCalendarDate(dayKey),
            i18n.resolvedLanguage ?? i18n.language
          ),
          category: t('opticalTransfer.share.dayEntryCount', { count: entries.length }),
        };
      }
    }
  };

  return <FoodInfoCard food={food()} intuitiveMode={intuitiveEatingMode} showChart={false} />;
}

export function ShareSavedView({ envelope, sentence }: ShareSavedViewProps) {
  const { skin } = useTheme();
  const displayFont = useDisplayFont();
  const { height } = useWindowDimensions();
  const loggyHeight = Math.min(
    LOGGY_HEIGHT.max,
    Math.max(LOGGY_HEIGHT.min, height * LOGGY_HEIGHT.windowShare)
  );

  return (
    <View className="items-center gap-4">
      <LoggyPose height={loggyHeight} pose={POSES[envelope.kind]} />
      <View className="items-center gap-1">
        <Text
          accessibilityRole="header"
          className={`text-center text-3xl text-text-primary ${isPlated(skin) ? '' : 'font-bold'}`}
          style={displayFont}
        >
          {sentence.title}
        </Text>
        <Text className="text-center text-base text-text-secondary">{sentence.where}</Text>
      </View>
      <View className="self-stretch">
        <SavedSummary envelope={envelope} />
      </View>
      {sentence.detail ? (
        <Text className="text-center text-sm text-text-secondary">{sentence.detail}</Text>
      ) : null}
    </View>
  );
}
