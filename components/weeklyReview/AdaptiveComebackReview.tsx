import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { SkinBox } from '@/components/skin/SkinBox';
import { Button } from '@/components/theme/Button';
import { ListRow } from '@/components/theme/ListRow';
import { COMEBACK_ROUTE } from '@/constants/comebackRoute';
import { comebackWeekBounds } from '@/utils/comeback/adaptiveComeback';
import {
  BARRIER_COPING_KEYS,
  BARRIER_LABEL_KEYS,
  FEEL_LABEL_KEYS,
} from '@/utils/comeback/comebackCopy';
import { outcomeAdvances, outcomeMeetsTarget } from '@/utils/comeback/comebackProgram';
import {
  COMEBACK_FEELS,
  type ComebackFeel,
  type ComebackState,
  type ComebackWeekOutcome,
} from '@/utils/comeback/comebackState';
import {
  comebackBoundary,
  COPING_BARRIERS,
  type CopingBarrier,
} from '@/utils/comeback/comebackSupport';

export function AdaptiveComebackReview({
  outcome,
  startedAt,
  today,
  busy,
  onAnswer,
  state,
  onPause,
  onReduceGoal,
  onExternalAttendance,
}: {
  outcome: ComebackWeekOutcome;
  startedAt: number;
  today: number;
  busy: boolean;
  state?: ComebackState;
  onPause?: () => void;
  onReduceGoal?: (days: number) => void;
  onExternalAttendance?: () => void;
  onAnswer: (startedAt: number, calendarWeek: number, feel: ComebackFeel) => void;
}) {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const [barrier, setBarrier] = useState<CopingBarrier | 'skip' | null>(null);
  const fallback = comebackWeekBounds(startedAt, outcome.calendarWeek);
  const start = state
    ? (comebackBoundary(state, (outcome.calendarWeek - 1) * 7, today) ?? fallback.start)
    : fallback.start;
  const end = state
    ? (comebackBoundary(state, outcome.calendarWeek * 7, today) ?? fallback.end)
    : fallback.end;
  const date = new Intl.DateTimeFormat(i18n.language, { month: 'short', day: 'numeric' });
  const workout = outcome.workoutTarget > 0;
  const done = workout ? outcome.workoutCount : outcome.foodDays;
  const target = workout ? outcome.workoutTarget : outcome.foodTarget;
  const meets = outcomeMeetsTarget(outcome);
  const loggedLine = outcome.reportedGoalMet
    ? t('comeback.support.externalConfirmed', { done, target })
    : t(workout ? 'comeback.support.loggedWorkouts' : 'comeback.adaptive.foodDays', {
        done,
        target,
      });
  const resultLine = meets
    ? t('comeback.adaptive.advance')
    : t(
        outcomeAdvances(outcome)
          ? 'comeback.adaptive.creditKept'
          : 'comeback.support.loggedShortfall'
      );
  const answer = (feel: ComebackFeel) => onAnswer(startedAt, outcome.calendarWeek, feel);

  return (
    <SkinBox
      className="gap-3 rounded-card border border-border-light bg-bg-card p-4"
      testID="adaptive-comeback-review"
    >
      <Text className="text-base font-semibold text-text-primary">
        {t('weeklyReview.comebackCheckin.title')}
      </Text>
      <Text className="text-xs text-text-secondary">
        {date.format(start)} – {date.format(end - 1)}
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
          {barrier !== null && barrier !== 'skip' ? (
            <>
              <Text className="text-sm text-text-secondary">{t(BARRIER_COPING_KEYS[barrier])}</Text>
              {barrier === 'elsewhere' && onExternalAttendance ? (
                <Button
                  label={t('comeback.support.externalMet')}
                  variant="outline"
                  size="md"
                  width="full"
                  disabled={busy}
                  onPress={onExternalAttendance}
                />
              ) : null}
              {(barrier === 'illness' || barrier === 'travel') && onPause ? (
                <Button
                  label={t('comeback.support.pause')}
                  variant="outline"
                  size="md"
                  width="full"
                  disabled={busy}
                  onPress={onPause}
                />
              ) : null}
              {barrier === 'soreness' || barrier === 'energy' ? (
                <Button
                  label={t('comeback.support.lighter')}
                  variant="outline"
                  size="md"
                  width="full"
                  disabled={busy}
                  onPress={() => answer('hard')}
                />
              ) : null}
              {(barrier === 'time' || barrier === 'schedule' || barrier === 'motivation') &&
              target > 1 &&
              onReduceGoal &&
              (state?.answers.daysPerWeek ?? target) >= target ? (
                <Button
                  label={t('comeback.support.reduceGoal', { count: target - 1 })}
                  variant="outline"
                  size="md"
                  width="full"
                  disabled={busy}
                  onPress={() => onReduceGoal(target - 1)}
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
          ) : null}
        </View>
      ) : null}
      {done > 0 || outcome.reportedGoalMet ? (
        <View className="gap-2">
          <Text className="text-sm text-text-secondary">{t('comeback.adaptive.feel')}</Text>
          {COMEBACK_FEELS.map((feel) => (
            <ListRow
              key={feel}
              title={t(FEEL_LABEL_KEYS[feel])}
              disabled={busy}
              onPress={() => answer(feel)}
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
          onPress={() => answer('right')}
        />
      )}
    </SkinBox>
  );
}
