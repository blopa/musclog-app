import { useRouter } from 'expo-router';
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
import { type ReactNode, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { PlatedBandCard } from '@/components/skin/PlatedBandCard';
import { PlatedOptionCard, PlatedOptionTile } from '@/components/skin/PlatedOptionRow';
import { SkinBox } from '@/components/skin/SkinBox';
import { SkinSurface } from '@/components/skin/SkinSurface';
import { Button } from '@/components/theme/Button';
import { ListRow } from '@/components/theme/ListRow';
import { TextButton } from '@/components/theme/TextButton';
import { COMEBACK_ROUTE } from '@/constants/comebackRoute';
import { useDisplayFont } from '@/hooks/useDisplayFont';
import { useTheme } from '@/hooks/useTheme';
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
import { isPlated } from '@/utils/skin';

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
  const router = useRouter();
  const { skin } = useTheme();
  const displayFont = useDisplayFont();
  const plated = isPlated(skin);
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

  const renderChoice = (
    key: string,
    title: string,
    icon: LucideIcon,
    index: number,
    onPress: () => void,
    disabled = false
  ) =>
    plated ? (
      <PlatedOptionCard
        key={key}
        index={index}
        selected={false}
        dimmed={disabled}
        accessibilityRole="button"
        accessibilityState={{ disabled }}
        disabled={disabled}
        onPress={onPress}
      >
        {({ ink }) => (
          <>
            <PlatedOptionTile index={index} icon={icon} />
            <Text className="min-w-0 flex-1 text-base font-semibold" style={{ color: ink }}>
              {title}
            </Text>
          </>
        )}
      </PlatedOptionCard>
    ) : (
      <ListRow key={key} title={title} disabled={disabled} onPress={onPress} />
    );

  const renderBarrier = (chosen: CopingBarrier) => {
    const remedyName = BARRIER_REMEDIES[chosen];
    const remedy = remedyName ? remedies[remedyName] : null;

    return (
      <>
        {plated ? (
          <SkinBox nested tone="highlight" className="gap-1 p-3">
            <Text className="text-base font-semibold text-text-primary">
              {t(BARRIER_LABEL_KEYS[chosen])}
            </Text>
            <Text className="text-sm text-text-secondary">{t(BARRIER_COPING_KEYS[chosen])}</Text>
          </SkinBox>
        ) : (
          <Text className="text-sm text-text-secondary">{t(BARRIER_COPING_KEYS[chosen])}</Text>
        )}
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
        {plated ? (
          <TextButton
            align="center"
            label={t('comeback.support.change')}
            onPress={() => setBarrier(null)}
          />
        ) : (
          <ListRow title={t('comeback.support.change')} onPress={() => setBarrier(null)} />
        )}
      </>
    );
  };

  const title = t('weeklyReview.comebackCheckin.title');
  const period = `${date.format(boundary(calendarWeek - 1))} – ${date.format(boundary(calendarWeek) - 1)}`;

  const renderLogged = (): ReactNode =>
    plated ? (
      <View className="gap-3">
        <Text className="pr-1 text-2xl font-bold text-text-primary" style={displayFont}>
          {loggedLine}
        </Text>
        <View
          className="flex-row gap-2"
          aria-hidden
          importantForAccessibility="no-hide-descendants"
        >
          {Array.from({ length: target }, (_, index) => (
            <View key={index} className="flex-1">
              <SkinSurface
                tone={index < done ? 'primary' : 'dark'}
                plate="none"
                outline="regular"
                tier="rect"
                faceStyle={{ height: 16 }}
              />
            </View>
          ))}
        </View>
      </View>
    ) : (
      <Text className="text-lg font-semibold tabular-nums text-text-primary">{loggedLine}</Text>
    );

  const content = (
    <>
      {renderLogged()}
      <Text className="text-sm text-text-secondary">{resultLine}</Text>
      {!meets && workout ? (
        <View className="gap-2">
          <Text
            className={`font-semibold text-text-primary ${plated ? 'pr-1 text-base' : 'text-sm'}`}
            style={plated ? displayFont : undefined}
          >
            {t('comeback.support.barrierTitle')}
          </Text>
          {barrier === null ? (
            <>
              {COPING_BARRIERS.map((reason, index) =>
                renderChoice(
                  reason,
                  t(BARRIER_LABEL_KEYS[reason]),
                  BARRIER_ICONS[reason],
                  index,
                  () => setBarrier(reason)
                )
              )}
              {plated ? (
                <TextButton
                  align="center"
                  label={t('comeback.support.skip')}
                  onPress={() => setBarrier('skip')}
                />
              ) : (
                <ListRow title={t('comeback.support.skip')} onPress={() => setBarrier('skip')} />
              )}
            </>
          ) : null}
          {barrier !== null && barrier !== 'skip' ? renderBarrier(barrier) : null}
        </View>
      ) : null}
      {done > 0 || reportedGoalMet ? (
        <View className="gap-2">
          <Text className="text-sm text-text-secondary">{t('comeback.adaptive.feel')}</Text>
          {COMEBACK_FEELS.map((feel, index) =>
            renderChoice(
              feel,
              t(FEEL_LABEL_KEYS[feel]),
              FEEL_ICONS[feel],
              index,
              () => onAnswer(feel),
              busy
            )
          )}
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
    </>
  );

  return plated ? (
    <PlatedBandCard
      tone="primary"
      title={title}
      subtitle={period}
      testID="adaptive-comeback-review"
    >
      <View className="gap-3 p-4">{content}</View>
    </PlatedBandCard>
  ) : (
    <SkinBox
      className="gap-3 rounded-card border border-border-light bg-bg-card p-4"
      testID="adaptive-comeback-review"
    >
      <Text className="text-base font-semibold text-text-primary">{title}</Text>
      <Text className="text-xs text-text-secondary">{period}</Text>
      {content}
    </SkinBox>
  );
}
