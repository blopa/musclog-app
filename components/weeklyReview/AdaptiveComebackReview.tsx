import {
  BatteryLow,
  CalendarX,
  Clock,
  Frown,
  Laugh,
  type LucideIcon,
  MapPin,
  Meh,
  Plane,
  Shuffle,
  Smile,
  Thermometer,
  Zap,
} from 'lucide-react-native';
import { Button } from 'platework/src/components/Button';
import { ChoiceRow } from 'platework/src/components/ChoiceRow';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import {
  BarrierAdvice,
  BarrierTitle,
  CheckinCard,
  LoggedTally,
  QuietChoice,
} from '@/components/weeklyReview/comebackCheckinParts';
import {
  BARRIER_LABEL_KEYS,
  COPING_BARRIERS,
  type CopingBarrier,
  FEEL_LABEL_KEYS,
} from '@/utils/comeback/comebackCopy';
import { comebackBoundary } from '@/utils/comeback/comebackPause';
import { outcomeAdvances, outcomeMeetsTarget } from '@/utils/comeback/comebackProgram';
import {
  COMEBACK_FEELS,
  type ComebackFeel,
  type ComebackState,
  type ComebackWeekOutcome,
} from '@/utils/comeback/comebackState';

type BarrierRemedy = 'external' | 'pause' | 'lighter' | 'reduceGoal';

const BARRIER_REMEDIES: Record<CopingBarrier, BarrierRemedy | null> = {
  time: 'reduceGoal',
  motivation: 'reduceGoal',
  schedule: 'reduceGoal',
  soreness: 'lighter',
  energy: 'lighter',
  illness: 'pause',
  travel: 'pause',
  elsewhere: 'external',
  boredom: null,
};

const BARRIER_ICONS: Record<CopingBarrier, LucideIcon> = {
  time: Clock,
  motivation: Zap,
  soreness: Frown,
  energy: BatteryLow,
  schedule: CalendarX,
  boredom: Shuffle,
  illness: Thermometer,
  travel: Plane,
  elsewhere: MapPin,
};

const FEEL_ICONS: Record<ComebackFeel, LucideIcon> = { easy: Laugh, right: Smile, hard: Meh };

export function AdaptiveComebackReview({
  review,
  state,
  today,
  busy,
  onAnswer,
  onPause,
  onReduceGoal,
  onExternalAttendance,
}: {
  review: { startedAt: number; week: ComebackWeekOutcome };
  state: ComebackState;
  today: number;
  busy: boolean;
  onAnswer: (feel?: ComebackFeel) => void;
  onPause: () => void;
  onReduceGoal: (days: number) => void;
  onExternalAttendance: () => void;
}) {
  const { t, i18n } = useTranslation();
  const [barrier, setBarrier] = useState<CopingBarrier | 'skip' | null>(null);
  const { calendarWeek, goal, done, target, reportedGoalMet } = review.week;
  const boundary = (weeks: number) => comebackBoundary(state, weeks * 7, today) ?? review.startedAt;
  const date = new Intl.DateTimeFormat(i18n.language, { month: 'short', day: 'numeric' });
  const workout = goal === 'workouts';
  const meets = outcomeMeetsTarget(review.week);
  const loggedLine = reportedGoalMet
    ? t('comeback.support.externalConfirmed', { done, target })
    : t(workout ? 'comeback.support.loggedWorkouts' : 'comeback.adaptive.foodDays', {
        done,
        target,
      });
  const resultLine = meets
    ? t('comeback.adaptive.advance')
    : t(
        outcomeAdvances(review.week)
          ? 'comeback.adaptive.creditKept'
          : 'comeback.support.loggedShortfall'
      );

  const remedies: Record<BarrierRemedy, { label: string; onPress: () => void } | null> = {
    external: { label: t('comeback.support.externalMet'), onPress: onExternalAttendance },
    pause: { label: t('comeback.support.pause'), onPress: onPause },
    lighter: { label: t('comeback.support.lighter'), onPress: () => onAnswer('hard') },
    reduceGoal:
      target > 1 && (state.answers.daysPerWeek ?? target) >= target
        ? {
            label: t('comeback.support.reduceGoal', { count: target - 1 }),
            onPress: () => onReduceGoal(target - 1),
          }
        : null,
  };

  const title = t('weeklyReview.comebackCheckin.title');
  const period = `${date.format(boundary(calendarWeek - 1))} – ${date.format(boundary(calendarWeek) - 1)}`;
  const chosenRemedy = barrier && barrier !== 'skip' ? BARRIER_REMEDIES[barrier] : null;

  return (
    <CheckinCard title={title} subtitle={period}>
      <LoggedTally line={loggedLine} done={done} target={target} />
      <Text className="text-sm text-text-secondary">{resultLine}</Text>
      {!meets && workout ? (
        <View className="gap-2">
          <BarrierTitle label={t('comeback.support.barrierTitle')} />
          {barrier === null ? (
            <>
              {COPING_BARRIERS.map((reason, index) => (
                <ChoiceRow
                  key={reason}
                  index={index}
                  title={t(BARRIER_LABEL_KEYS[reason])}
                  tileIcon={BARRIER_ICONS[reason]}
                  onPress={() => setBarrier(reason)}
                />
              ))}
              <QuietChoice label={t('comeback.support.skip')} onPress={() => setBarrier('skip')} />
            </>
          ) : null}
          {barrier !== null && barrier !== 'skip' ? (
            <BarrierAdvice
              barrier={barrier}
              remedy={chosenRemedy ? remedies[chosenRemedy] : null}
              busy={busy}
              onChange={() => setBarrier(null)}
            />
          ) : null}
        </View>
      ) : null}
      {done > 0 || reportedGoalMet ? (
        <View className="gap-2">
          <Text className="text-sm text-text-secondary">{t('comeback.adaptive.feel')}</Text>
          {COMEBACK_FEELS.map((feel, index) => (
            <ChoiceRow
              key={feel}
              index={index}
              title={t(FEEL_LABEL_KEYS[feel])}
              tileIcon={FEEL_ICONS[feel]}
              disabled={busy}
              onPress={() => onAnswer(feel)}
            />
          ))}
        </View>
      ) : (
        <Button
          label={t('comeback.adaptive.acknowledge')}
          variant="accent"
          size="md"
          width="full"
          disabled={busy}
          onPress={() => onAnswer()}
        />
      )}
    </CheckinCard>
  );
}
