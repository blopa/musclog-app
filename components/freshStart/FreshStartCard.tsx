import { differenceInCalendarDays } from 'date-fns';
import { Dumbbell, Utensils, X } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import {
  ActivityHeatmapStrip,
  type ActivityStripRow,
} from '@/components/charts/ActivityHeatmapStrip';
import { FreshStartSheet } from '@/components/freshStart/FreshStartSheet';
import { StruckText } from '@/components/freshStart/StruckText';
import { SkinBox } from '@/components/skin/SkinBox';
import { Button } from '@/components/theme/Button';
import { IconButton } from '@/components/theme/IconButton';
import { TextButton } from '@/components/theme/TextButton';
import type { UseFreshStartResult } from '@/hooks/useFreshStart';
import { useLocalToday } from '@/hooks/useLocalToday';
import type { FreshStartTrack } from '@/utils/freshStart/types';

const MIN_STRIP_DAYS = 7;

const OFFER_BODY_KEYS = {
  training: 'freshStart.card.bodyTraining',
  food: 'freshStart.card.bodyFood',
  both: 'freshStart.card.bodyBoth',
} satisfies Record<'training' | 'food' | 'both', string>;

function offerBodyKind(tracks: FreshStartTrack[]): 'training' | 'food' | 'both' {
  if (tracks.length > 1) {
    return 'both';
  }

  return tracks[0] === 'food' ? 'food' : 'training';
}

function dayRows(isos: string[]) {
  return isos.map((date) => ({ date, value: 1 }));
}

function JoinedCard({
  freshStart,
  onEdit,
}: {
  freshStart: UseFreshStartResult;
  onEdit: () => void;
}) {
  const { t } = useTranslation();
  const today = useLocalToday();
  const { progress, state } = freshStart;

  const dayCount = useMemo(() => {
    if (state.joinedAt === null) {
      return MIN_STRIP_DAYS;
    }

    return Math.max(MIN_STRIP_DAYS, differenceInCalendarDays(today, state.joinedAt) + 1);
  }, [state.joinedAt, today]);

  const rows = useMemo<ActivityStripRow[]>(() => {
    const result: ActivityStripRow[] = [];
    if (state.training) {
      result.push({
        key: 'training',
        label: t('freshStart.joined.stripWorkouts'),
        icon: Dumbbell,
        days: dayRows(freshStart.workoutDayIsos),
        maxValue: 1,
        describeValue: (value) =>
          value > 0 ? t('freshStart.joined.stripWorkoutDay') : t('freshStart.joined.stripNone'),
      });
    }

    if (state.food) {
      result.push({
        key: 'food',
        label: t('freshStart.joined.stripFood'),
        icon: Utensils,
        days: dayRows(freshStart.foodDayIsos),
        maxValue: 1,
        describeValue: (value) =>
          value > 0 ? t('freshStart.joined.stripFoodDay') : t('freshStart.joined.stripNone'),
      });
    }

    return result;
  }, [state.training, state.food, freshStart.workoutDayIsos, freshStart.foodDayIsos, t]);

  const tracks = progress?.tracks ?? [];
  const anyBehind = tracks.some((entry) => entry.behind);
  const isLastDay = progress?.isLastDay ?? false;

  return (
    <SkinBox
      className="gap-3 rounded-card border border-border-light bg-bg-card p-4"
      testID="fresh-start-card-joined"
    >
      <Text className="text-base font-semibold text-text-primary">
        {t('freshStart.joined.title')}
      </Text>
      <View className="gap-1">
        {tracks.map((entry) => (
          <Text
            key={entry.track}
            className="text-sm text-text-primary"
            testID={`fresh-start-line-${entry.track}`}
          >
            {entry.track === 'training'
              ? t('freshStart.joined.training', { done: entry.done, target: entry.target })
              : t('freshStart.joined.food', { count: entry.target, done: entry.done })}
          </Text>
        ))}
      </View>
      <ActivityHeatmapStrip
        rows={rows}
        endDate={new Date(today)}
        dayCount={dayCount}
        title={t('freshStart.joined.stripTitle')}
      />
      <StruckText
        text={t('freshStart.joined.rest')}
        className="text-sm text-text-primary"
        testID="fresh-start-rest"
      />
      {anyBehind ? (
        <StruckText
          text={t('freshStart.joined.behind')}
          className="text-sm text-text-primary"
          testID="fresh-start-behind"
        />
      ) : null}
      {isLastDay && progress ? (
        <View className="gap-1" testID="fresh-start-last-day">
          <StruckText text={t('freshStart.joined.lastDay')} className="text-sm text-text-primary" />
          {state.training ? (
            <Text className="text-sm text-text-secondary">
              {t('freshStart.joined.totalsTraining', { count: progress.totals.training })}
            </Text>
          ) : null}
          {state.food ? (
            <Text className="text-sm text-text-secondary">
              {t('freshStart.joined.totalsFood', { count: progress.totals.food })}
            </Text>
          ) : null}
        </View>
      ) : null}
      <View className="flex-row">
        <TextButton label={t('freshStart.card.edit')} onPress={onEdit} testID="fresh-start-edit" />
      </View>
    </SkinBox>
  );
}

function OfferCard({
  freshStart,
  onOpen,
}: {
  freshStart: UseFreshStartResult;
  onOpen: () => void;
}) {
  const { t } = useTranslation();

  return (
    <SkinBox
      className="gap-3 rounded-card border border-border-light bg-bg-card p-4"
      testID="fresh-start-card"
    >
      <View className="min-w-0 gap-1 pr-8">
        <StruckText
          text={t('freshStart.card.title')}
          className="text-base font-semibold text-text-primary"
        />
        <Text className="text-sm text-text-secondary">
          {t(OFFER_BODY_KEYS[offerBodyKind(freshStart.view.tracks)])}
        </Text>
      </View>
      <Button
        label={t('freshStart.card.open')}
        variant="accent"
        size="md"
        width="full"
        onPress={onOpen}
        testID="fresh-start-open"
      />
      <View className="absolute right-1 top-1">
        <IconButton
          icon={X}
          variant="ghost"
          size="sm"
          accessibilityLabel={t('freshStart.card.dismiss')}
          onPress={() => void freshStart.dismiss()}
          testID="fresh-start-dismiss"
        />
      </View>
    </SkinBox>
  );
}

export function FreshStartCard({ freshStart }: { freshStart: UseFreshStartResult }) {
  const [sheetOpen, setSheetOpen] = useState(false);
  const kind = freshStart.view.kind;

  if (kind === 'hidden') {
    return null;
  }

  return (
    <>
      {kind === 'joined' ? (
        <JoinedCard freshStart={freshStart} onEdit={() => setSheetOpen(true)} />
      ) : (
        <OfferCard freshStart={freshStart} onOpen={() => setSheetOpen(true)} />
      )}
      <FreshStartSheet
        visible={sheetOpen}
        onClose={() => setSheetOpen(false)}
        freshStart={freshStart}
        mode={kind === 'joined' ? 'edit' : 'start'}
      />
    </>
  );
}
