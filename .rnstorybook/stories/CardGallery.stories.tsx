// Examples sourced from the in-app cards QA gallery, rendered in isolation.
import type { Meta, StoryObj } from '@storybook/react-native';
import {
  Activity,
  Bell,
  ChevronRight,
  Dumbbell,
  Heart,
  Moon,
  Repeat,
  Scale,
  Sparkles,
  Trophy,
  UtensilsCrossed,
  Zap,
} from 'lucide-react-native';
import { useState } from 'react';
import { Text, View } from 'react-native';
import { fn } from 'storybook/test';

import { CaloriesRemainingCard } from '@/components/cards/CaloriesRemainingCard';
import { ChatMealCard } from '@/components/cards/ChatMealCard';
import { ChatWorkoutCard } from '@/components/cards/ChatWorkoutCard';
import { ChatWorkoutCompletedCard } from '@/components/cards/ChatWorkoutCompletedCard';
import { CurrentGoalsCard } from '@/components/cards/CurrentGoalsCard';
import { DailySummaryCard } from '@/components/cards/DailySummaryCard/DailySummaryCard';
import { DailySummaryEmptyState } from '@/components/cards/DailySummaryCard/DailySummaryEmptyState';
import { DateTimeSelectorCard } from '@/components/cards/DateTimeSelectorCard';
import { DetailedItemCard } from '@/components/cards/DetailedItemCard';
import { FoodInfoCard } from '@/components/cards/FoodInfoCard';
import { FoodItemCard } from '@/components/cards/FoodItemCard';
import { FoodSearchItemCard } from '@/components/cards/FoodSearchItemCard';
import { GenericCard } from '@/components/cards/GenericCard';
import { GoalHistoryCard } from '@/components/cards/GoalHistoryCard';
import { HealthCategoryCard } from '@/components/cards/HealthCategoryCard';
import { HistoryBodyMetricCard } from '@/components/cards/HistoryBodyMetricCard';
import { InfoCard } from '@/components/cards/InfoCard';
import { LegalLinksCard } from '@/components/cards/LegalLinksCard';
import { MacroCard } from '@/components/cards/MacroCard';
import { MealGroupCard } from '@/components/cards/MealGroupCard';
import { MealItemCard } from '@/components/cards/MealItemCard';
import { MoodSelectorCard } from '@/components/cards/MoodSelectorCard';
import { NewWorkoutCard } from '@/components/cards/NewWorkoutCard';
import { NotificationCard } from '@/components/cards/NotificationCard';
import { SameAsYesterdayCard } from '@/components/cards/SameAsYesterdayCard';
import { SelectedExerciseCard } from '@/components/cards/SelectedExerciseCard';
import { SettingsCard } from '@/components/cards/SettingsCard';
import { StatCard } from '@/components/cards/StatCard';
import { TdeeCard } from '@/components/cards/TdeeCard';
import { WeeklyStreakCard } from '@/components/cards/WeeklyStreakCard';
import { WorkoutCard } from '@/components/cards/WorkoutCard';
import { WorkoutStatCard } from '@/components/cards/WorkoutStatCard';
import { WorkoutSummaryStatsCard } from '@/components/cards/WorkoutSummaryStatsCard';
import { ListGroup } from '@/components/theme/ListGroup';
import { useTheme } from '@/hooks/useTheme';
const meta = { title: 'Cards/Gallery' } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;
function Demo({ example }: { example: string }) {
  const theme = useTheme();
  const [mood, setMood] = useState(3);
  switch (example) {
    case 'WeeklyStreak':
      return (
        <View style={{ gap: 16 }}>
          <WeeklyStreakCard
            workoutsThisWeek={5}
            weeklyGoal={6}
            streakDays={56}
            bestStreakDays={82}
            bestStreakLabel="Best streak"
          />

          <WeeklyStreakCard
            workoutsThisWeek={5}
            streakDays={56}
            bestStreakDays={82}
            bestStreakLabel="Best streak"
            onCreateWorkoutGoalPress={fn()}
          />
        </View>
      );
    case 'FeaturedWorkout':
      return (
        <View style={{ gap: 16 }}>
          <WorkoutCard
            name="Push Day"
            lastCompleted="2026-01-08"
            exerciseCount={5}
            duration="45 mins"
            variant="featured"
            onStart={fn()}
            onMore={fn()}
          />
        </View>
      );
    case 'DailySummary':
      return (
        <View style={{ gap: 16 }}>
          <DailySummaryCard
            calories={{ consumed: 1800, goal: 2200 }}
            macros={{
              protein: { value: 165, goal: 220 },
              carbs: { value: 250, goal: 220 },
              fats: { value: 73, goal: 73 },
              fiber: { value: 18, goal: 25 },
            }}
          />
        </View>
      );
    case 'DailySummaryEmptyState':
      return (
        <View style={{ gap: 16 }}>
          <DailySummaryEmptyState onSetGoals={fn()} />
        </View>
      );
    case 'CurrentGoals':
      return (
        <View style={{ gap: 16 }}>
          <CurrentGoalsCard
            goal={{
              phase: 'cutting',
              calories: 2200,
              protein: 165,
              carbs: 220,
              fat: 73,
              targetWeight: 75,
              bodyFat: 15,
              ffmi: 22.5,
              bmi: 24.2,
              goalDate: '2026-03-15',
            }}
          />
        </View>
      );
    case 'GoalHistory':
      return (
        <View style={{ gap: 16 }}>
          <GoalHistoryCard
            goal={{
              id: '1',
              dateRange: 'Jan 2024 - Mar 2024',
              phase: 'cutting',
              calories: 2000,
              protein: 150,
              carbs: 200,
              fat: 67,
              weight: 78,
              bodyFat: 18,
            }}
            isLast={false}
          />

          <GoalHistoryCard
            goal={{
              id: '2',
              dateRange: 'Apr 2024 - Jun 2024',
              phase: 'maintenance',
              calories: 2300,
              protein: 172,
              carbs: 230,
              fat: 77,
              weight: 75,
              bodyFat: 16,
            }}
            isLast={true}
          />
        </View>
      );
    case 'WorkoutStats':
      return (
        <View style={{ gap: 16 }}>
          <WorkoutStatCard title="Total Workouts" value={120} />
        </View>
      );
    case 'CaloriesRemaining':
      return (
        <View style={{ gap: 16 }}>
          <CaloriesRemainingCard
            calories={{ consumed: 1800, total: 2200, percentage: 82 }}
            macros={{
              protein: {
                percentage: 40,
                amount: '120g',
                goal: 150,
                color: theme.colors.status.brandBright,
                progressColor: theme.colors.status.indigo,
              },
              carbs: {
                percentage: 50,
                amount: '200g',
                goal: 250,
                color: theme.colors.status.indigo,
                progressColor: theme.colors.status.brandBright,
              },
              fat: {
                percentage: 10,
                amount: '50g',
                goal: 80,
                color: theme.colors.status.error,
                progressColor: theme.colors.status.error,
              },
            }}
          />
        </View>
      );
    case 'WorkoutCard':
      return (
        <View style={{ gap: 16 }}>
          <WorkoutCard
            name="Pull Day B"
            lastCompleted="2 days ago"
            exerciseCount={6}
            duration="50 mins"
            variant="standard"
            onStart={fn()}
            onArchive={fn()}
            onMore={fn()}
          />
        </View>
      );
    case 'FoodInfo':
      return (
        <View style={{ gap: 16 }}>
          <FoodInfoCard
            food={{
              name: 'Grilled Chicken Breast',
              category: 'Protein',
              calories: 231,
              protein: 43,
              carbs: 0,
              fat: 5,
            }}
          />
        </View>
      );
    case 'Notifications':
      return (
        <View style={{ gap: 16 }}>
          <View className="gap-4">
            <NotificationCard
              type="ai-insight"
              icon={<Sparkles size={theme.iconSize.xl} color={theme.colors.accent.primary} />}
              iconBg={theme.colors.accent.primary10}
              title="AI Workout Suggestion"
              description="Based on your progress, we recommend adding 2 more sets to your bench press."
              time="2 hours ago"
              unread={true}
            />
            <NotificationCard
              type="workout-reminder"
              icon={<Bell size={theme.iconSize.xl} color={theme.colors.status.info} />}
              iconBg={theme.colors.status.info10}
              title="Workout Reminder"
              description="Don't forget your Push Day workout scheduled for today at 6:00 PM"
              time="5 hours ago"
              hasAction={true}
              onActionPress={fn()}
            />
            <NotificationCard
              type="workout-completed"
              icon={<Trophy size={theme.iconSize.xl} color={theme.colors.status.warning} />}
              iconBg={theme.colors.status.warning10}
              title="Workout Completed!"
              description="Great job completing your Leg Day workout. You hit 3 personal records!"
              time="Yesterday"
            />
          </View>
        </View>
      );
    case 'MacroCards':
      return (
        <View style={{ gap: 16 }}>
          <View className="flex-row gap-3">
            <MacroCard
              name="Protein"
              percentage={40}
              amount="120g"
              goal={150}
              color={theme.colors.macros.protein.text}
              progressColor={theme.colors.macros.protein.bg}
            />
            <MacroCard
              name="Carbs"
              percentage={45}
              amount="200g"
              goal={250}
              color={theme.colors.macros.carbs.text}
              progressColor={theme.colors.macros.carbs.bg}
            />
            <MacroCard
              name="Fat"
              percentage={15}
              amount="50g"
              goal={80}
              color={theme.colors.macros.fat.text}
              progressColor={theme.colors.macros.fat.bg}
            />
          </View>
        </View>
      );
    case 'UpNextExercise':
      return (
        <View style={{ gap: 16 }}>
          <DetailedItemCard
            item={{
              name: 'Barbell Bench Press',
              itemOne: { value: 80, icon: Dumbbell },
              itemTwo: { value: 10, icon: Repeat },
              itemThree: { value: '3x8', icon: ChevronRight },
              media: require('../../assets/musclog-icon-fallback.webp'),
            }}
            onPress={fn()}
          />
        </View>
      );
    case 'SelectedExercise':
      return (
        <View style={{ gap: 16 }}>
          <SelectedExerciseCard
            exerciseName="Barbell Bench Press"
            exerciseCategory="Chest"
            exerciseType="Compound"
            onChange={fn()}
          />
        </View>
      );
    case 'NewWorkoutCard':
      return (
        <View style={{ gap: 16 }}>
          <NewWorkoutCard
            icon={<Sparkles size={theme.iconSize.lg} color={theme.colors.text.primary} />}
            title="Generate with AI"
            subtitle="Let Musclog build a personalized routine based on your goals and equipment."
            onPress={fn()}
          />

          <NewWorkoutCard
            icon={<Sparkles size={theme.iconSize.lg} color={theme.colors.text.primary} />}
            title="Create New Workout"
            subtitle="Start from a template or build your own"
            onPress={fn()}
          />
        </View>
      );
    case 'FoodItem':
      return (
        <View style={{ gap: 16 }}>
          <FoodItemCard
            name="Pancakes with Syrup"
            description="Fluffy pancakes with maple syrup"
            calories={320}
            protein={8}
            carbs={45}
            fat={12}
            mealType="breakfast"
            onMorePress={fn()}
          />

          <FoodItemCard
            name="Caesar Salad"
            description="Fresh romaine lettuce with parmesan"
            calories={250}
            protein={15}
            carbs={12}
            fat={18}
            mealType="lunch"
            onMorePress={fn()}
          />

          <FoodItemCard
            name="Grilled Salmon"
            description="Atlantic salmon with lemon and herbs"
            calories={280}
            protein={35}
            carbs={0}
            fat={18}
            mealType="dinner"
            onMorePress={fn()}
          />

          <FoodItemCard
            name="Apple Slices"
            description="Fresh apple slices with peanut butter"
            calories={150}
            protein={4}
            carbs={20}
            fat={8}
            mealType="snack"
            onMorePress={fn()}
          />

          <FoodItemCard
            name="Protein Shake"
            description="Post-workout recovery shake"
            calories={200}
            protein={25}
            carbs={15}
            fat={3}
            mealType="other"
            onMorePress={fn()}
          />

          <FoodItemCard
            name="Greek Yogurt Bowl"
            description="Image that fails to load"
            calories={180}
            protein={20}
            carbs={14}
            fat={4}
            image={{ uri: 'data:image/png;base64,broken' }}
            onMorePress={fn()}
          />

          <MealGroupCard
            name="Chicken Burrito Bowl"
            calories={640}
            protein={52}
            carbs={48}
            fat={22}
            onMorePress={fn()}
          />

          <MealGroupCard
            name="Pasta Night"
            calories={720}
            protein={24}
            carbs={110}
            fat={18}
            variant="compact"
            onMorePress={fn()}
          />
        </View>
      );
    case 'WorkoutSummaryStats':
      return (
        <View style={{ gap: 16 }}>
          <WorkoutSummaryStatsCard
            totalTime="45 min"
            volume="2,400"
            volumeUnit="kg"
            personalRecords={3}
          />
        </View>
      );
    case 'StatCard':
      return (
        <View style={{ gap: 16 }}>
          <View className="flex-row gap-3">
            <StatCard
              title="Total Volume"
              value="12,500"
              unit="kg"
              change="+5.2%"
              changeType="positive"
              icon={Activity}
              iconColor={theme.colors.accent.primary}
            />
            <StatCard
              title="Workouts"
              value="48"
              change="-2.1%"
              changeType="warning"
              icon={Zap}
              iconColor={theme.colors.status.warning}
            />
          </View>
        </View>
      );
    case 'ChatWorkout':
      return (
        <View style={{ gap: 16 }}>
          <ChatWorkoutCard
            title="Chat Workout"
            duration="30 mins"
            level="Intermediate"
            exerciseCount={5}
            calories={200}
            image={{
              uri: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Y9ZGb4AAAAASUVORK5CYII=',
            }}
            onStartWorkout={fn()}
          />
        </View>
      );
    case 'ChatWorkoutCompleted':
      return (
        <View style={{ gap: 16 }}>
          <ChatWorkoutCompletedCard
            workoutName="Push Day"
            volume="2,450 kg"
            duration="45m"
            personalRecords={3}
            onViewDetails={fn()}
          />

          <View className="mt-4">
            <ChatWorkoutCompletedCard
              workoutName="Leg Day"
              volume="3,120 kg"
              duration="1h 5m"
              personalRecords={0}
              onViewDetails={fn()}
            />
          </View>
        </View>
      );
    case 'ChatMealCard':
      return (
        <View style={{ gap: 16 }}>
          <ChatMealCard
            meals={[
              {
                mealType: 'snack',
                calories: 320,
                protein: 25,
                carbs: 45,
                fats: 8,
                wasTracked: false,
              },
            ]}
            onViewDetails={fn()}
          />

          <View className="mt-4">
            <ChatMealCard
              meals={[
                {
                  mealType: 'lunch',
                  calories: 450,
                  protein: 35,
                  carbs: 52,
                  fats: 12,
                  wasTracked: false,
                },
              ]}
              onViewDetails={fn()}
            />
          </View>

          <View className="mt-4">
            <ChatMealCard
              meals={[
                {
                  mealType: 'breakfast',
                  calories: 280,
                  protein: 20,
                  carbs: 38,
                  fats: 6,
                  wasTracked: true,
                },
              ]}
              onViewDetails={fn()}
            />
          </View>
        </View>
      );
    case 'MealItem':
      return (
        <View style={{ gap: 16 }}>
          <MealItemCard
            title="Breakfast"
            tags={['Healthy', 'Quick']}
            calories={350}
            macros={{ protein: '25g', carbs: '30g', fat: '10g' }}
            macroGrams={{ protein: 25, carbs: 30, fat: 10 }}
            onMenuPress={fn()}
          />
        </View>
      );
    case 'Settings':
      return (
        <View style={{ gap: 16 }}>
          <ListGroup>
            <SettingsCard
              icon={<Sparkles size={theme.iconSize.xl} color={theme.colors.accent.primary} />}
              title="Settings"
              subtitle="Manage your app settings."
              onPress={fn()}
            />
          </ListGroup>
        </View>
      );
    case 'HealthCategories':
      return (
        <View style={{ gap: 16 }}>
          <View className="flex-row flex-wrap gap-3">
            <HealthCategoryCard
              icon={UtensilsCrossed}
              label="Nutrition"
              backgroundColor={theme.colors.status.indigo10}
              iconColor={theme.colors.status.indigoLight}
            />
            <HealthCategoryCard
              icon={Scale}
              label="Weight"
              backgroundColor={theme.colors.accent.primary20}
              iconColor={theme.colors.status.brandBright}
            />
            <HealthCategoryCard
              icon={Moon}
              label="Sleep"
              backgroundColor={theme.colors.accent.primary10}
              iconColor={theme.colors.accent.primary}
            />
            <HealthCategoryCard
              icon={Heart}
              label="Vitals"
              backgroundColor={theme.colors.status.purple10}
              iconColor={theme.colors.status.purple}
            />
          </View>
        </View>
      );
    case 'TDEECard':
      return (
        <View style={{ gap: 16 }}>
          <TdeeCard />
        </View>
      );
    case 'InfoCard':
      return (
        <View style={{ gap: 16 }}>
          <InfoCard
            variant="accent"
            icon={Sparkles}
            label="AI Insight"
            message="Based on your recent workouts, consider increasing protein intake by 10g for better recovery."
            onDismiss={fn()}
          />

          <View className="mt-4">
            <InfoCard
              variant="warning"
              icon={Bell}
              label="Reminder"
              message="Don't forget to log your workout today!"
              size="sm"
            />
          </View>

          <View className="mt-4">
            <InfoCard
              variant="success"
              icon={Trophy}
              label="Achievement"
              message="You've completed 5 workouts this week! Keep it up!"
              size="xs"
              inlineLabel={true}
            />
          </View>
        </View>
      );
    case 'DateTimeSelector':
      return (
        <View style={{ gap: 16 }}>
          <DateTimeSelectorCard
            type="date"
            value={new Date()}
            onEdit={fn()}
            label="Workout Date"
            formattedValue="January 15, 2026"
          />

          <View className="mt-4">
            <DateTimeSelectorCard
              type="time"
              value={new Date()}
              onEdit={fn()}
              label="Workout Time"
              formattedValue="6:00 PM"
            />
          </View>
        </View>
      );
    case 'FoodSearchItem':
      return (
        <View style={{ gap: 16 }}>
          <FoodSearchItemCard
            food={{
              id: '1',
              source: 'local',
              name: 'Grilled Chicken Breast',
              description: 'Lean protein source',
              calories: 165,
              protein: 31,
              carbs: 0,
              fat: 3.6,
              grade: 'A',
              gradeColor: theme.colors.status.success,
              iconComponent: UtensilsCrossed,
              iconColor: theme.colors.accent.primary,
            }}
            onAddPress={fn()}
          />

          <View className="mt-4">
            <FoodSearchItemCard
              food={{
                id: '2',
                source: 'local',
                name: 'Brown Rice',
                description: 'Whole grain carbohydrate',
                calories: 216,
                protein: 5,
                carbs: 45,
                fat: 1.8,
                iconName: 'utensils-crossed',
              }}
              onAddPress={fn()}
            />
          </View>
        </View>
      );
    case 'GenericCard':
      return (
        <View style={{ gap: 16 }}>
          <GenericCard variant="flat">
            <View className="p-4">
              <Text className="text-lg font-semibold text-text-primary">Flat</Text>
              <Text className="mt-2 text-sm text-text-secondary">
                background.card + an ink/5 hairline, no shadow. The default — use for almost every
                card.
              </Text>
            </View>
          </GenericCard>

          <View className="mt-4">
            <GenericCard variant="raised">
              <View className="p-4">
                <Text className="text-lg font-semibold text-text-primary">Raised</Text>
                <Text className="mt-2 text-sm text-text-secondary">
                  background.cardElevated + the same hairline + shadows.md. Reserve for the one
                  emphasis card on a screen.
                </Text>
              </View>
            </GenericCard>
          </View>

          <View className="mt-4">
            <GenericCard variant="hero">
              <View className="p-4">
                <Text
                  className="text-lg font-semibold"
                  style={{ color: theme.colors.colorfulCard.ink }}
                >
                  Hero
                </Text>
                <Text
                  className="mt-2 text-sm"
                  style={{ color: theme.colors.colorfulCard.inkSecondary }}
                >
                  The colorfulCard fill. Reserved for DailySummaryCard — do not add a second
                  consumer without updating docs/DESIGN.md.
                </Text>
              </View>
            </GenericCard>
          </View>

          <View className="mt-4">
            <GenericCard isPressable onPress={fn()}>
              <View className="p-4">
                <Text className="text-lg font-semibold text-text-primary">Pressable</Text>
                <Text className="mt-2 text-sm text-text-secondary">
                  Any variant can be pressable; feedback is a scale-down only.
                </Text>
              </View>
            </GenericCard>
          </View>

          <View className="mt-4 flex-row gap-3">
            <GenericCard fill>
              <View className="p-3">
                <Text className="text-sm font-semibold text-text-primary">fill (row 1/2)</Text>
              </View>
            </GenericCard>
            <GenericCard fill>
              <View className="p-3">
                <Text className="text-sm font-semibold text-text-primary">fill (row 2/2)</Text>
              </View>
            </GenericCard>
          </View>
        </View>
      );
    case 'HistoryBodyMetric':
      return (
        <View style={{ gap: 16 }}>
          <HistoryBodyMetricCard
            entry={{
              id: '1',
              date: 'Jan 15, 2026',
              value: '75.2 kg',
              change: '-0.8 kg',
              changeType: 'down',
              note: 'Morning weight',
              icon: Scale,
              iconColor: theme.colors.status.info,
              iconBg: theme.colors.status.info10,
            }}
          />

          <View className="mt-4">
            <HistoryBodyMetricCard
              entry={{
                id: '2',
                date: 'Jan 14, 2026',
                value: '15.2%',
                change: '+0.3%',
                changeType: 'up',
                note: 'Body fat percentage',
                icon: Activity,
                iconColor: theme.colors.status.warning,
                iconBg: theme.colors.status.warning10,
              }}
            />
          </View>
        </View>
      );
    case 'LegalLinks':
      return (
        <View style={{ gap: 16 }}>
          <LegalLinksCard />
        </View>
      );
    case 'MoodSelector':
      return (
        <View style={{ gap: 16 }}>
          <MoodSelectorCard value={mood} onChange={setMood} />
        </View>
      );
    case 'SameAsYesterday':
      return (
        <View style={{ gap: 16 }}>
          <SameAsYesterdayCard
            yesterdayMealData={{
              logs: [],
              totalCalories: 450,
              totalProtein: 35,
              totalCarbs: 42,
              totalFat: 15,
              items: [
                { name: 'Grilled Chicken', calories: 180 },
                { name: 'Brown Rice', calories: 150 },
                { name: 'Broccoli', calories: 120 },
              ],
            }}
            mealLabel="Lunch"
            onAddAllPress={fn()}
          />
        </View>
      );
    default:
      return null;
  }
}

export const WeeklyStreakExample: Story = { render: (_args) => <Demo example="WeeklyStreak" /> };
export const FeaturedWorkoutExample: Story = {
  render: (_args) => <Demo example="FeaturedWorkout" />,
};
export const DailySummaryExample: Story = { render: (_args) => <Demo example="DailySummary" /> };
export const DailySummaryEmptyStateExample: Story = {
  render: (_args) => <Demo example="DailySummaryEmptyState" />,
};
export const CurrentGoalsExample: Story = { render: (_args) => <Demo example="CurrentGoals" /> };
export const GoalHistoryExample: Story = { render: (_args) => <Demo example="GoalHistory" /> };
export const WorkoutStatsExample: Story = { render: (_args) => <Demo example="WorkoutStats" /> };
export const CaloriesRemainingExample: Story = {
  render: (_args) => <Demo example="CaloriesRemaining" />,
};
export const WorkoutCardExample: Story = { render: (_args) => <Demo example="WorkoutCard" /> };
export const FoodInfoExample: Story = { render: (_args) => <Demo example="FoodInfo" /> };
export const NotificationsExample: Story = { render: (_args) => <Demo example="Notifications" /> };
export const MacroCardsExample: Story = { render: (_args) => <Demo example="MacroCards" /> };
export const UpNextExerciseExample: Story = {
  render: (_args) => <Demo example="UpNextExercise" />,
};
export const SelectedExerciseExample: Story = {
  render: (_args) => <Demo example="SelectedExercise" />,
};
export const NewWorkoutCardExample: Story = {
  render: (_args) => <Demo example="NewWorkoutCard" />,
};
export const FoodItemExample: Story = { render: (_args) => <Demo example="FoodItem" /> };
export const WorkoutSummaryStatsExample: Story = {
  render: (_args) => <Demo example="WorkoutSummaryStats" />,
};
export const StatCardExample: Story = { render: (_args) => <Demo example="StatCard" /> };
export const ChatWorkoutExample: Story = { render: (_args) => <Demo example="ChatWorkout" /> };
export const ChatWorkoutCompletedExample: Story = {
  render: (_args) => <Demo example="ChatWorkoutCompleted" />,
};
export const ChatMealCardExample: Story = { render: (_args) => <Demo example="ChatMealCard" /> };
export const MealItemExample: Story = { render: (_args) => <Demo example="MealItem" /> };
export const SettingsExample: Story = { render: (_args) => <Demo example="Settings" /> };
export const HealthCategoriesExample: Story = {
  render: (_args) => <Demo example="HealthCategories" />,
};
export const TDEECardExample: Story = { render: (_args) => <Demo example="TDEECard" /> };
export const InfoCardExample: Story = { render: (_args) => <Demo example="InfoCard" /> };
export const DateTimeSelectorExample: Story = {
  render: (_args) => <Demo example="DateTimeSelector" />,
};
export const FoodSearchItemExample: Story = {
  render: (_args) => <Demo example="FoodSearchItem" />,
};
export const GenericCardExample: Story = { render: (_args) => <Demo example="GenericCard" /> };
export const HistoryBodyMetricExample: Story = {
  render: (_args) => <Demo example="HistoryBodyMetric" />,
};
export const LegalLinksExample: Story = { render: (_args) => <Demo example="LegalLinks" /> };
export const MoodSelectorExample: Story = { render: (_args) => <Demo example="MoodSelector" /> };
export const SameAsYesterdayExample: Story = {
  render: (_args) => <Demo example="SameAsYesterday" />,
};
