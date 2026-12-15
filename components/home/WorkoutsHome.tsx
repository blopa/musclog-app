import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { HomeMoodPrompt } from '@/components/cards/HomeMoodPrompt';
import { HomeSupplementPrompt } from '@/components/cards/HomeSupplementPrompt';
import { ComebackCard } from '@/components/comeback/ComebackCard';
import { AppUpdateBanner } from '@/components/home/AppUpdateBanner';
import { DailyHomeFooter } from '@/components/home/DailyHomeFooter';
import { HomeActionsRow } from '@/components/home/HomeActionsRow';
import { HomeHeatmaps } from '@/components/home/HomeHeatmaps';
import { HomeRecentWorkouts } from '@/components/home/HomeRecentWorkouts';
import { type HomeBodyProps } from '@/components/home/useHomeShell';
import { WeeklyHomeSummary } from '@/components/home/WeeklyHomeSummary';
import { YearInReviewCard } from '@/components/home/YearInReviewCard';
import ShowMoreButton from '@/components/ShowMoreButton';
import { WeeklyReviewCard } from '@/components/WeeklyReviewCard';
import { useWorkoutTodayActions } from '@/components/workout/useWorkoutTodayActions';
import { WorkoutTodayCard } from '@/components/workout/WorkoutTodayCard';
import { WorkoutTodayModals } from '@/components/workout/WorkoutTodayModals';

export function WorkoutsHome({
  today,
  currentTdee,
  homeActions,
  showHomeSteps,
  showStartWorkoutLink,
  recentWorkouts,
  isLoadingRecentWorkouts,
  homeActionHandlers,
  onOpenFitnessGoalsManagement,
  onOpenWorkoutHistory,
  onStartWorkout,
  onSelectWorkout,
}: HomeBodyProps) {
  const { t } = useTranslation();
  const todayActions = useWorkoutTodayActions();
  const [isMoodPromptVisible, setIsMoodPromptVisible] = useState(false);

  return (
    <>
      <View className="mx-4 mb-4 gap-4">
        <AppUpdateBanner />
        <ComebackCard />
        <YearInReviewCard />
        <WorkoutTodayCard {...todayActions.todayCardProps} />
      </View>

      <View className="mb-4 px-4">
        <WeeklyHomeSummary
          date={today}
          includeFoodStreak={false}
          onCreateWorkoutGoalPress={onOpenFitnessGoalsManagement}
        />
        {showHomeSteps ? (
          <DailyHomeFooter
            date={today}
            tdee={currentTdee}
            cardShowsEaten={true}
            consumedKcal={null}
          />
        ) : null}
      </View>

      <View className="mx-4">
        <HomeMoodPrompt onVisibilityChange={setIsMoodPromptVisible} />
        <HomeSupplementPrompt blockedByHigherPriorityPrompt={isMoodPromptVisible} />
      </View>

      <HomeActionsRow selected={homeActions} onActionPress={(key) => homeActionHandlers[key]()} />

      <View className="mx-4 mb-4">
        <WeeklyReviewCard compact quietUntilReady />
      </View>

      <HomeHeatmaps today={today} />

      <View className="mx-4 mb-6">
        <View className="flex-row items-center justify-between">
          <Text className="text-lg font-semibold text-text-primary">
            {t('home.sections.recentWorkouts')}
          </Text>
          <ShowMoreButton onPress={onOpenWorkoutHistory} label={t('common.seeAll')} />
        </View>

        <HomeRecentWorkouts
          workouts={recentWorkouts}
          isLoading={isLoadingRecentWorkouts}
          onStartWorkout={onStartWorkout}
          onSelectWorkout={onSelectWorkout}
          showStartWorkoutLink={showStartWorkoutLink}
        />
      </View>

      <WorkoutTodayModals actions={todayActions} />
    </>
  );
}
