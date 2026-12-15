import { useState } from 'react';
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
import { HomeRecentFoods } from '@/components/home/HomeRecentFoods';
import { HomeRecentWorkouts } from '@/components/home/HomeRecentWorkouts';
import { type HomeBodyProps } from '@/components/home/useHomeShell';
import { WeeklyHomeSummary } from '@/components/home/WeeklyHomeSummary';
import { YearInReviewCard } from '@/components/home/YearInReviewCard';
import ShowMoreButton from '@/components/ShowMoreButton';
import { WeeklyReviewCard } from '@/components/WeeklyReviewCard';
import { WorkoutTodayCard } from '@/components/workout/WorkoutTodayCard';

export function BothHome(props: HomeBodyProps) {
  const { t } = useTranslation();
  const [isMoodPromptVisible, setIsMoodPromptVisible] = useState(false);
  const [isWaterPromptVisible, setIsWaterPromptVisible] = useState(false);
  const currentNutritionGoal = props.dailySummary.nutritionGoal;

  return (
    <>
      <View className="mx-4 mb-4 gap-4">
        <AppUpdateBanner />
        <ComebackCard />
        <YearInReviewCard />
        <WorkoutTodayCard activeOnly />
      </View>
      <View className="mb-4 px-4">
        {props.homeSummaryCard === 'weekly_streak' ? (
          <WeeklyHomeSummary
            date={props.today}
            onCreateWorkoutGoalPress={props.onOpenFitnessGoalsManagement}
          />
        ) : (
          <DailyHomeSummary
            date={props.today}
            summary={props.dailySummary}
            intuitiveEatingMode={props.intuitiveEatingMode}
            nutritionDisplay={props.nutritionDisplay}
            onOpenMenu={props.onOpenDailySummaryMenu}
            onSetGoals={props.onOpenNutritionGoals}
          />
        )}
        {props.showHomeSteps ? (
          <DailyHomeFooter
            date={props.today}
            tdee={props.currentTdee}
            cardShowsEaten={props.homeSummaryCard !== 'weekly_streak'}
            consumedKcal={
              props.intuitiveEatingMode || !currentNutritionGoal
                ? null
                : props.dailySummary.calories.consumed
            }
          />
        ) : null}
      </View>

      <View className="mx-4">
        <HomeMoodPrompt onVisibilityChange={setIsMoodPromptVisible} />
        <HomeWaterPrompt
          tdee={props.currentTdee}
          blockedByHigherPriorityPrompt={isMoodPromptVisible}
          onVisibilityChange={setIsWaterPromptVisible}
        />
        <HomeSupplementPrompt
          blockedByHigherPriorityPrompt={isMoodPromptVisible || isWaterPromptVisible}
        />
      </View>

      <HomeActionsRow
        selected={props.homeActions}
        onActionPress={(key) => props.homeActionHandlers[key]()}
      />
      <View className="mx-4 mb-4">
        <WeeklyReviewCard compact quietUntilReady />
      </View>
      <HomeHeatmaps today={props.today} />
      <View className="mx-4 mb-6">
        <View className="flex-row items-center justify-between">
          <Text className="text-lg font-semibold text-text-primary">
            {t('home.sections.recentFoods')}
          </Text>
          <ShowMoreButton onPress={props.onSeeAllFoods} label={t('common.seeAll')} />
        </View>

        <HomeRecentFoods
          entries={props.recentNutritionLogs}
          isLoading={props.isLoadingRecentFoods}
          intuitiveMode={props.intuitiveEatingMode}
          onAddFood={props.onOpenAddFood}
          onSelectEntry={props.onSelectFoodEntry}
        />
      </View>

      <View className="mx-4 mb-6">
        <View className="flex-row items-center justify-between">
          <Text className="text-lg font-semibold text-text-primary">
            {t('home.sections.recentWorkouts')}
          </Text>
          <ShowMoreButton onPress={props.onOpenWorkoutHistory} label={t('common.seeAll')} />
        </View>

        <HomeRecentWorkouts
          workouts={props.recentWorkouts}
          isLoading={props.isLoadingRecentWorkouts}
          onStartWorkout={props.onStartWorkout}
          onSelectWorkout={props.onSelectWorkout}
          showStartWorkoutLink={props.showStartWorkoutLink}
        />
      </View>
    </>
  );
}
