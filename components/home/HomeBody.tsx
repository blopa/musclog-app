import { type ReactNode, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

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
import ShowMoreButton from '@/components/ShowMoreButton';
import { WeeklyReviewCard } from '@/components/WeeklyReviewCard';
import { useWorkoutTodayActions } from '@/components/workout/useWorkoutTodayActions';
import { WorkoutTodayCard } from '@/components/workout/WorkoutTodayCard';
import { WorkoutTodayModals } from '@/components/workout/WorkoutTodayModals';
import { type HomeActionKey } from '@/constants/homeActions';
import { type ConfettiActivity } from '@/context/ConfettiInteractionsContext';
import { type DailyNutritionSummary } from '@/hooks/useDailyNutritionSummary';
import { useReconciledHomeActions } from '@/hooks/useReconciledHomeActions';
import { useSettings } from '@/hooks/useSettings';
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
  const reconciledActions = useReconciledHomeActions(homeActions);
  const hasGoal = dailySummary.nutritionGoal != null;
  const consumedKcal =
    sections.food && !intuitiveEatingMode && hasGoal ? dailySummary.calories.consumed : null;

  return (
    <>
      <View className="mx-4 mb-4 gap-4">
        <AppUpdateBanner />
        <ComebackCard />
        <YearInReviewCard />
        <HomeWorkoutToday full={sections.fullWorkoutToday} triggerConfetti={triggerConfetti} />
      </View>
      <View className="mb-4 px-4">
        {sections.summary === 'weekly' ? (
          <WeeklyHomeSummary
            date={today}
            includeFoodStreak={sections.weeklyIncludesFoodStreak}
            onCreateWorkoutGoalPress={onOpenFitnessGoalsManagement}
          />
        ) : (
          <DailyHomeSummary
            date={today}
            summary={dailySummary}
            intuitiveEatingMode={intuitiveEatingMode}
            nutritionDisplay={nutritionDisplay}
            onOpenMenu={onOpenDailySummaryMenu}
            onSetGoals={onOpenNutritionGoals}
          />
        )}
        {sections.steps ? (
          <DailyHomeFooter
            date={today}
            tdee={currentTdee}
            cardShowsEaten={sections.footerCardShowsEaten}
            consumedKcal={consumedKcal}
          />
        ) : null}
      </View>

      <HomePrompts food={sections.food} tdee={currentTdee} />

      <HomeActionsRow selected={homeActions} onActionPress={(key) => homeActionHandlers[key]()} />
      <View className="mx-4 mb-4">
        <WeeklyReviewCard compact quietUntilReady />
      </View>
      <HomeHeatmaps today={today} />
      {sections.food ? (
        <HomeRecentSection title={t('home.sections.recentFoods')} onSeeAll={onSeeAllFoods}>
          <HomeRecentFoods
            entries={recentFoods.entries}
            isLoading={recentFoods.isLoading}
            intuitiveMode={intuitiveEatingMode}
            onAddFood={onOpenAddFood}
            onSelectEntry={onSelectFoodEntry}
          />
        </HomeRecentSection>
      ) : null}
      {sections.workouts ? (
        <HomeRecentSection
          title={t('home.sections.recentWorkouts')}
          onSeeAll={onOpenWorkoutHistory}
        >
          <HomeRecentWorkouts
            workouts={recentWorkouts.workouts}
            isLoading={recentWorkouts.isLoading}
            onStartWorkout={onStartWorkout}
            onSelectWorkout={onSelectWorkout}
            showStartWorkoutLink={!reconciledActions.includes('start_workout')}
          />
        </HomeRecentSection>
      ) : null}
    </>
  );
}
