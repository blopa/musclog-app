// Goal, streak, and metric card examples rendered in isolation.
import type { Meta, StoryObj } from '@storybook/react-native';
import { Activity, Heart, Moon, Scale, UtensilsCrossed, Zap } from 'lucide-react-native';
import { View } from 'react-native';
import { fn } from 'storybook/test';

import { CurrentGoalsCard } from '@/components/cards/CurrentGoalsCard';
import { GoalHistoryCard } from '@/components/cards/GoalHistoryCard';
import { HealthCategoryCard } from '@/components/cards/HealthCategoryCard';
import { HistoryBodyMetricCard } from '@/components/cards/HistoryBodyMetricCard';
import { StatCard } from '@/components/cards/StatCard';
import { TdeeCard } from '@/components/cards/TdeeCard';
import { WeeklyStreakCard } from '@/components/cards/WeeklyStreakCard';
import { useTheme } from '@/hooks/useTheme';

const meta = { title: 'Cards/Goals' } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

function StatCardPreview() {
  const theme = useTheme();
  return (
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
  );
}

function HealthCategoriesPreview() {
  const theme = useTheme();
  return (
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
  );
}

function HistoryBodyMetricPreview() {
  const theme = useTheme();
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
  );
}

export const WeeklyStreakExample: Story = {
  render: (_args) => (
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
  ),
};

export const CurrentGoalsExample: Story = {
  render: (_args) => (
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
  ),
};

export const GoalHistoryExample: Story = {
  render: (_args) => (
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
  ),
};

export const StatCardExample: Story = {
  render: (_args) => <StatCardPreview />,
};

export const HealthCategoriesExample: Story = {
  render: (_args) => <HealthCategoriesPreview />,
};

export const TDEECardExample: Story = {
  render: (_args) => <TdeeCard />,
};

export const HistoryBodyMetricExample: Story = {
  render: (_args) => <HistoryBodyMetricPreview />,
};
