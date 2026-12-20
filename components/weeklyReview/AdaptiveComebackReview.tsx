import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { SkinBox } from '@/components/skin/SkinBox';
import { Button } from '@/components/theme/Button';
import { ListRow } from '@/components/theme/ListRow';
import { COMEBACK_ROUTE } from '@/constants/comebackRoute';
import {
  BARRIER_COPING_KEYS,
  BARRIER_LABEL_KEYS,
  FEEL_LABEL_KEYS,
} from '@/utils/comeback/comebackCopy';
import { COPING_BARRIERS, type CopingBarrier } from '@/utils/comeback/comebackCopy';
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
  const router = useRouter();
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

  const renderBarrier = (chosen: CopingBarrier) => {
    const remedyName = BARRIER_REMEDIES[chosen];
    const remedy = remedyName ? remedies[remedyName] : null;

    return (
      <>
        <Text className="text-sm text-text-secondary">{t(BARRIER_COPING_KEYS[chosen])}</Text>
        {remedy ? (
          <Button
            label={remedy.label}
            variant="outline"
            size="md"
            width="full"
            disabled={busy}
            onPress={remedy.onPress}
          />
        ) : null}
        <Button
          label={t('comeback.support.open')}
          variant="outline"
          size="md"
          width="full"
          onPress={() => router.push(COMEBACK_ROUTE)}
        />
        <ListRow title={t('comeback.support.change')} onPress={() => setBarrier(null)} />
      </>
    );
  };

  return (
    <SkinBox
      className="gap-3 rounded-card border border-border-light bg-bg-card p-4"
      testID="adaptive-comeback-review"
    >
      <Text className="text-base font-semibold text-text-primary">
        {t('weeklyReview.comebackCheckin.title')}
      </Text>
      <Text className="text-xs text-text-secondary">
        {date.format(boundary(calendarWeek - 1))} – {date.format(boundary(calendarWeek) - 1)}
      </Text>
      <Text className="text-lg font-semibold tabular-nums text-text-primary">{loggedLine}</Text>
      <Text className="text-sm text-text-secondary">{resultLine}</Text>
      {!meets && workout ? (
        <View className="gap-2">
          <Text className="text-sm font-semibold text-text-primary">
            {t('comeback.support.barrierTitle')}
          </Text>
          {barrier === null ? (
            <>
              {COPING_BARRIERS.map((reason) => (
                <ListRow
                  key={reason}
                  title={t(BARRIER_LABEL_KEYS[reason])}
                  onPress={() => setBarrier(reason)}
                />
              ))}
              <ListRow title={t('comeback.support.skip')} onPress={() => setBarrier('skip')} />
            </>
          ) : null}
          {barrier !== null && barrier !== 'skip' ? renderBarrier(barrier) : null}
        </View>
      ) : null}
      {done > 0 || reportedGoalMet ? (
        <View className="gap-2">
          <Text className="text-sm text-text-secondary">{t('comeback.adaptive.feel')}</Text>
          {COMEBACK_FEELS.map((feel) => (
            <ListRow
              key={feel}
              title={t(FEEL_LABEL_KEYS[feel])}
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
    </SkinBox>
  );
}
