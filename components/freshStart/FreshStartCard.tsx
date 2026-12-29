import { differenceInCalendarDays } from 'date-fns';
import { Dumbbell, Pencil, Utensils, X } from 'lucide-react-native';
import { Button } from 'platework/src/components/Button';
import { IconButton } from 'platework/src/components/IconButton';
import { SkinBox } from 'platework/src/skin/SkinBox';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import {
  ActivityHeatmapStrip,
  type ActivityStripRow,
} from '@/components/charts/ActivityHeatmapStrip';
import { FreshStartSheet } from '@/components/freshStart/FreshStartSheet';
import { StruckText } from '@/components/freshStart/StruckText';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import type { UseFreshStartResult } from '@/hooks/useFreshStart';
import { useLocalToday } from '@/hooks/useLocalToday';
import { struckSpokenLabel } from '@/utils/freshStart/struckText';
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

const JOINED_MESSAGES = {
  rest: { key: 'freshStart.joined.rest', testID: 'fresh-start-rest' },
  behind: { key: 'freshStart.joined.behind', testID: 'fresh-start-behind' },
  lastDay: { key: 'freshStart.joined.lastDay', testID: 'fresh-start-last-day' },
} satisfies Record<string, { key: string; testID: string }>;

function joinedMessage(isLastDay: boolean, anyBehind: boolean) {
  if (isLastDay) {
    return JOINED_MESSAGES.lastDay;
  }

  return anyBehind ? JOINED_MESSAGES.behind : JOINED_MESSAGES.rest;
}

function JoinedCard({
  freshStart,
  onEdit,
}: {
  freshStart: UseFreshStartResult;
  onEdit: () => void;
}) {
  const { t } = useTranslation();
  const { formatInteger } = useFormatAppNumber();
  const today = useLocalToday();
  const { progress, state } = freshStart;

  const dayCount = useMemo(() => {
    if (state.joinedAt === null) {
      return MIN_STRIP_DAYS;
    }

    return Math.max(MIN_STRIP_DAYS, differenceInCalendarDays(today, state.joinedAt) + 1);
  }, [state.joinedAt, today]);

  const progressTracks = progress?.tracks;
  const anyBehind = progressTracks?.some((entry) => entry.behind) ?? false;
  const isLastDay = progress?.isLastDay ?? false;
  const message = joinedMessage(isLastDay, anyBehind);

  const rows = useMemo<ActivityStripRow[]>(() => {
    const result: ActivityStripRow[] = [];
    const trainingProgress = progressTracks?.find((entry) => entry.track === 'training');
    const foodProgress = progressTracks?.find((entry) => entry.track === 'food');
    if (state.training) {
      result.push({
        key: 'training',
        label: t('freshStart.joined.stripWorkouts'),
        icon: Dumbbell,
        days: dayRows(freshStart.workoutDayIsos),
        maxValue: 1,
        describeValue: (value) =>
          value > 0 ? t('freshStart.joined.stripWorkoutDay') : t('freshStart.joined.stripNone'),
        trailing: trainingProgress
          ? {
              text: `${formatInteger(trainingProgress.done)}/${formatInteger(trainingProgress.target)}`,
              accessibilityLabel: t('freshStart.joined.training', {
                done: trainingProgress.done,
                target: trainingProgress.target,
              }),
            }
          : undefined,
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
        trailing: foodProgress
          ? {
              text: `${formatInteger(foodProgress.done)}/${formatInteger(foodProgress.target)}`,
              accessibilityLabel: t('freshStart.joined.food', {
                count: foodProgress.target,
                done: foodProgress.done,
              }),
            }
          : undefined,
      });
    }

    return result;
  }, [
    state.training,
    state.food,
    progressTracks,
    freshStart.workoutDayIsos,
    freshStart.foodDayIsos,
    formatInteger,
    t,
  ]);

  const messageText = t(message.key);
  const totals = [
    state.training
      ? t('freshStart.joined.totalsTraining', { count: progress?.totals.training })
      : null,
    state.food ? t('freshStart.joined.totalsFood', { count: progress?.totals.food }) : null,
  ]
    .filter((line) => line !== null)
    .join(' ');

  return (
    <SkinBox
      className="rounded-card border border-border-light bg-bg-card p-3"
      testID="fresh-start-card-joined"
    >
      <ActivityHeatmapStrip
        rows={rows}
        endDate={new Date(today)}
        dayCount={dayCount}
        title={struckSpokenLabel(messageText)}
        titleNode={
          <StruckText
            text={messageText}
            className="text-xs font-medium text-text-primary"
            testID={message.testID}
          />
        }
        sideAccessory={
          <IconButton
            icon={Pencil}
            variant="ghost"
            size="sm"
            accessibilityLabel={t('freshStart.card.edit')}
            onPress={onEdit}
            testID="fresh-start-edit"
          />
        }
      />
      {isLastDay && progress ? (
        <Text className="mt-2 text-xs text-text-secondary" testID="fresh-start-totals">
          {totals}
        </Text>
      ) : null}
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
      <View className="mx-4 mb-4">
        {kind === 'joined' ? (
          <JoinedCard freshStart={freshStart} onEdit={() => setSheetOpen(true)} />
        ) : (
          <OfferCard freshStart={freshStart} onOpen={() => setSheetOpen(true)} />
        )}
      </View>
      <FreshStartSheet
        visible={sheetOpen}
        onClose={() => setSheetOpen(false)}
        freshStart={freshStart}
        mode={kind === 'joined' ? 'edit' : 'start'}
      />
    </>
  );
}
