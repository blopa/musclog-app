import { AnimatedContent } from 'platework/src/components/AnimatedContent';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { WeeklyStreakCard } from '@/components/cards/WeeklyStreakCard';
import { ComebackProgressService } from '@/database/services/ComebackProgressService';
import { useComebackState } from '@/hooks/useComebackState';
import { useLocalToday } from '@/hooks/useLocalToday';
import { useMacroStreak } from '@/hooks/useMacroStreak';
import { useWeeklyWorkoutProgress } from '@/hooks/useWeeklyWorkoutProgress';

const PLACEHOLDER_STREAK = {
  workoutsThisWeek: 0,
  weeklyGoal: 3,
  streakDays: 10,
  bestStreakDays: 10,
};

type WeeklyHomeSummaryProps = {
  date: Date;
  onCreateWorkoutGoalPress: () => void;
  includeFoodStreak?: boolean;
};

export function WeeklyHomeSummary({
  date,
  onCreateWorkoutGoalPress,
  includeFoodStreak = true,
}: WeeklyHomeSummaryProps) {
  const { t } = useTranslation();
  const calendarToday = useLocalToday();
  const {
    currentStreak: macroStreak,
    bestStreak: bestMacroStreak,
    isLoading: isLoadingStreak,
  } = useMacroStreak({ date, visible: includeFoodStreak });
  const { state: comebackState, phase: comebackPhase, today } = useComebackState();
  const comebackRunning = comebackState.status === 'active' && comebackPhase === 'ramp';
  const [activeDays, setActiveDays] = useState<number | null>(null);
  useEffect(() => {
    if (!comebackRunning) {
      return;
    }

    let cancelled = false;
    ComebackProgressService.activeDaysThisWeek(comebackState)
      .then((count) => {
        if (!cancelled) {
          setActiveDays(count);
        }
      })
      .catch(() => undefined);

    return () => {
      cancelled = true;
    };
  }, [comebackRunning, comebackState, today]);
  const showActiveDays = comebackRunning && activeDays !== null;
  const {
    workoutsThisWeek,
    weeklyGoal,
    isLoading: isLoadingWeeklyWorkoutProgress,
  } = useWeeklyWorkoutProgress({
    date: new Date(calendarToday),
    visible: true,
  });

  const hideStreak = comebackPhase === 'paused' || (!includeFoodStreak && !showActiveDays);

  if ((includeFoodStreak && isLoadingStreak) || isLoadingWeeklyWorkoutProgress) {
    return (
      <WeeklyStreakCard
        isLoading
        {...PLACEHOLDER_STREAK}
        bestStreakLabel={t('weeklyStreakCard.bestStreak')}
        hideStreak={hideStreak}
      />
    );
  }

  return (
    <AnimatedContent>
      <WeeklyStreakCard
        workoutsThisWeek={workoutsThisWeek}
        weeklyGoal={weeklyGoal}
        streakDays={showActiveDays ? activeDays : macroStreak}
        bestStreakDays={bestMacroStreak}
        streakLabel={showActiveDays ? t('weeklyStreakCard.activeDays') : undefined}
        hideBestStreak={showActiveDays}
        hideStreak={hideStreak}
        bestStreakLabel={t('weeklyStreakCard.bestStreak')}
        onCreateWorkoutGoalPress={onCreateWorkoutGoalPress}
      />
    </AnimatedContent>
  );
}
