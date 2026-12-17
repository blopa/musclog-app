import { Lock } from 'lucide-react-native';
import { type ReactNode, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { GenericCard } from '@/components/cards/GenericCard';
import { HomeMoodPrompt } from '@/components/cards/HomeMoodPrompt';
import { HomeSupplementPrompt } from '@/components/cards/HomeSupplementPrompt';
import { HomeWaterPrompt } from '@/components/cards/HomeWaterPrompt';
import { ComebackCard } from '@/components/comeback/ComebackCard';
import { AppUpdateBanner } from '@/components/home/AppUpdateBanner';
import { DailyHomeFooter } from '@/components/home/DailyHomeFooter';
import { DailyHomeSummary } from '@/components/home/DailyHomeSummary';
import { HomeActionsRow } from '@/components/home/HomeActionsRow';
import { HomeHeatmaps } from '@/components/home/HomeHeatmaps';
import { type HomeRecentFoodEntry, HomeRecentFoods } from '@/components/home/HomeRecentFoods';
import { HomeRecentWorkouts } from '@/components/home/HomeRecentWorkouts';
import { type HomeSections } from '@/components/home/homeSections';
import { WeeklyHomeSummary } from '@/components/home/WeeklyHomeSummary';
import { YearInReviewCard } from '@/components/home/YearInReviewCard';
import { LOCK_AREA_COPY } from '@/components/lock/lockAreas';
import ShowMoreButton from '@/components/ShowMoreButton';
import { Button } from '@/components/theme/Button';
import { WeeklyReviewCard } from '@/components/WeeklyReviewCard';
import { useWorkoutTodayActions } from '@/components/workout/useWorkoutTodayActions';
import { WorkoutTodayCard } from '@/components/workout/WorkoutTodayCard';
import { WorkoutTodayModals } from '@/components/workout/WorkoutTodayModals';
import { type HomeActionKey } from '@/constants/homeActions';
import { useAppLock } from '@/context/AppLockContext';
import { type ConfettiActivity } from '@/context/ConfettiInteractionsContext';
import { type DailyNutritionSummary } from '@/hooks/useDailyNutritionSummary';
import { useReconciledHomeActions } from '@/hooks/useReconciledHomeActions';
import { useSettings } from '@/hooks/useSettings';
import { useTheme } from '@/hooks/useTheme';
import { type useWorkoutHistory } from '@/hooks/useWorkoutHistory';

export type HomeBodyProps = {
  sections: HomeSections;
  today: Date;
  currentTdee: number | null;
  dailySummary: DailyNutritionSummary;
  recentFoods: { entries: HomeRecentFoodEntry[]; isLoading: boolean };
  recentWorkouts: {
    workouts: ReturnType<typeof useWorkoutHistory>['workouts'];
    isLoading: boolean;
  };
  homeActionHandlers: Record<HomeActionKey, () => void>;
  triggerConfetti: (activity: ConfettiActivity) => void;
  onOpenDailySummaryMenu: () => void;
  onOpenNutritionGoals: () => void;
  onOpenFitnessGoalsManagement: () => void;
  onOpenAddFood: () => void;
  onSeeAllFoods: () => void;
  onSelectFoodEntry: (entry: HomeRecentFoodEntry) => void;
  onOpenWorkoutHistory: () => void;
  onStartWorkout: () => void;
  onSelectWorkout: (workoutId: string) => void;
};

function HomeWorkoutToday({
  full,
  triggerConfetti,
}: {
  full: boolean;
  triggerConfetti: HomeBodyProps['triggerConfetti'];
}) {
  if (full) {
    return <FullHomeWorkoutToday triggerConfetti={triggerConfetti} />;
  }

  return <WorkoutTodayCard activeOnly />;
}

function FullHomeWorkoutToday({
  triggerConfetti,
}: {
  triggerConfetti: HomeBodyProps['triggerConfetti'];
}) {
  const actions = useWorkoutTodayActions({ triggerConfetti });

  return (
    <>
      <WorkoutTodayCard {...actions.todayCardProps} />
      <WorkoutTodayModals actions={actions} />
    </>
  );
}

function HomePrompts({ food, tdee }: { food: boolean; tdee: number | null }) {
  const [isMoodVisible, setIsMoodVisible] = useState(false);
  const [isWaterVisible, setIsWaterVisible] = useState(false);

  return (
    <View className="mx-4">
      <HomeMoodPrompt onVisibilityChange={setIsMoodVisible} />
      {food ? (
        <HomeWaterPrompt
          tdee={tdee}
          blockedByHigherPriorityPrompt={isMoodVisible}
          onVisibilityChange={setIsWaterVisible}
        />
      ) : null}
      <HomeSupplementPrompt
        blockedByHigherPriorityPrompt={isMoodVisible || (food && isWaterVisible)}
      />
    </View>
  );
}

function HomeRecentSection({
  title,
  onSeeAll,
  children,
}: {
  title: string;
  onSeeAll: () => void;
  children: ReactNode;
}) {
  const { t } = useTranslation();

  return (
    <View className="mx-4 mb-6">
      <View className="flex-row items-center justify-between">
        <Text className="text-lg font-semibold text-text-primary">{title}</Text>
        <ShowMoreButton onPress={onSeeAll} label={t('common.seeAll')} />
      </View>
      {children}
    </View>
  );
}

function HomeLockedCard({
  area,
  onUnlock,
}: {
  area: 'nutrition' | 'workout';
  onUnlock: () => void;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const copy = LOCK_AREA_COPY[area];

  return (
    <GenericCard variant="flat">
      <View className="flex-row items-center gap-3 p-4" testID={`home-locked-${area}`}>
        <Lock size={theme.iconSize.lg} color={theme.colors.text.secondary} />
        <View className="min-w-0 flex-1 gap-0.5">
          <Text className="text-base font-semibold text-text-primary">
            {t(copy.lockedTitleKey)}
          </Text>
          <Text className="text-sm text-text-secondary">{t(copy.lockedDescriptionKey)}</Text>
        </View>
        <Button
          label={t('cycle.lock.unlock')}
          variant="secondary"
          size="sm"
          width="auto"
          onPress={onUnlock}
        />
      </View>
    </GenericCard>
  );
}

export function HomeBody({
  sections,
  today,
  currentTdee,
  dailySummary,
  recentFoods,
  recentWorkouts,
  homeActionHandlers,
  triggerConfetti,
  onOpenDailySummaryMenu,
  onOpenNutritionGoals,
  onOpenFitnessGoalsManagement,
  onOpenAddFood,
  onSeeAllFoods,
  onSelectFoodEntry,
  onOpenWorkoutHistory,
  onStartWorkout,
  onSelectWorkout,
}: HomeBodyProps) {
  const { t } = useTranslation();
  const { intuitiveEatingMode, nutritionDisplay, homeActions } = useSettings();
  const { isLocked, pending: lockPending, unlock } = useAppLock();
  const nutritionLocked = isLocked('nutrition');
  const workoutLocked = isLocked('workout');
  const showFood = sections.food && !nutritionLocked;
  const showWorkouts = sections.workouts && !workoutLocked;
  const reconciledActions = useReconciledHomeActions(homeActions);
  const hasGoal = dailySummary.nutritionGoal != null;
  const consumedKcal =
    showFood && !intuitiveEatingMode && hasGoal ? dailySummary.calories.consumed : null;

  const showComeback = !workoutLocked && !nutritionLocked;
  const includeFoodStreak = sections.weeklyIncludesFoodStreak && !nutritionLocked;
  const showLockedRecentFoods =
    !showFood && sections.food && sections.summary === 'weekly' && !lockPending;
  const showLockedRecentWorkouts =
    !showWorkouts && sections.workouts && sections.summary === 'daily' && !lockPending;

  let summaryContent: ReactNode = null;
  if (sections.summary === 'weekly') {
    if (!workoutLocked) {
      summaryContent = (
        <WeeklyHomeSummary
          date={today}
          includeFoodStreak={includeFoodStreak}
          onCreateWorkoutGoalPress={onOpenFitnessGoalsManagement}
        />
      );
    } else if (!lockPending) {
      summaryContent = <HomeLockedCard area="workout" onUnlock={() => void unlock()} />;
    }
  } else if (!nutritionLocked) {
    summaryContent = (
      <DailyHomeSummary
        date={today}
        summary={dailySummary}
        intuitiveEatingMode={intuitiveEatingMode}
        nutritionDisplay={nutritionDisplay}
        onOpenMenu={onOpenDailySummaryMenu}
        onSetGoals={onOpenNutritionGoals}
      />
    );
  } else if (!lockPending) {
    summaryContent = <HomeLockedCard area="nutrition" onUnlock={() => void unlock()} />;
  }

  let recentFoodsContent: ReactNode = null;
  if (showFood) {
    recentFoodsContent = (
      <HomeRecentSection title={t('home.sections.recentFoods')} onSeeAll={onSeeAllFoods}>
        <HomeRecentFoods
          entries={recentFoods.entries}
          isLoading={recentFoods.isLoading}
          intuitiveMode={intuitiveEatingMode}
          onAddFood={onOpenAddFood}
          onSelectEntry={onSelectFoodEntry}
        />
      </HomeRecentSection>
    );
  } else if (showLockedRecentFoods) {
    recentFoodsContent = (
      <View className="mx-4 mb-6">
        <HomeLockedCard area="nutrition" onUnlock={() => void unlock()} />
      </View>
    );
  }

  let recentWorkoutsContent: ReactNode = null;
  if (showWorkouts) {
    recentWorkoutsContent = (
      <HomeRecentSection title={t('home.sections.recentWorkouts')} onSeeAll={onOpenWorkoutHistory}>
        <HomeRecentWorkouts
          workouts={recentWorkouts.workouts}
          isLoading={recentWorkouts.isLoading}
          onStartWorkout={onStartWorkout}
          onSelectWorkout={onSelectWorkout}
          showStartWorkoutLink={!reconciledActions.includes('start_workout')}
        />
      </HomeRecentSection>
    );
  } else if (showLockedRecentWorkouts) {
    recentWorkoutsContent = (
      <View className="mx-4 mb-6">
        <HomeLockedCard area="workout" onUnlock={() => void unlock()} />
      </View>
    );
  }

  return (
    <>
      <View className="mx-4 mb-4 gap-4">
        <AppUpdateBanner />
        {showComeback ? <ComebackCard /> : null}
        <YearInReviewCard />
        {!workoutLocked ? (
          <HomeWorkoutToday full={sections.fullWorkoutToday} triggerConfetti={triggerConfetti} />
        ) : null}
      </View>
      <View className="mb-4 px-4">
        {summaryContent}
        {sections.steps ? (
          <DailyHomeFooter
            date={today}
            tdee={currentTdee}
            cardShowsEaten={sections.footerCardShowsEaten}
            consumedKcal={consumedKcal}
          />
        ) : null}
      </View>

      <HomePrompts food={showFood} tdee={currentTdee} />

      <HomeActionsRow selected={homeActions} onActionPress={(key) => homeActionHandlers[key]()} />
      <View className="mx-4 mb-4">
        <WeeklyReviewCard compact quietUntilReady />
      </View>
      <HomeHeatmaps today={today} />
      {recentFoodsContent}
      {recentWorkoutsContent}
    </>
  );
}
