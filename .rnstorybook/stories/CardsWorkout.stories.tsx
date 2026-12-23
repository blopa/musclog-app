// Workout card examples rendered in isolation.
import type { Meta, StoryObj } from '@storybook/react-native';
import { ChevronRight, Dumbbell, Repeat, Sparkles } from 'lucide-react-native';
import { View } from 'react-native';
import { fn } from 'storybook/test';

import { ChatWorkoutCard } from '@/components/cards/ChatWorkoutCard';
import { ChatWorkoutCompletedCard } from '@/components/cards/ChatWorkoutCompletedCard';
import { DetailedItemCard } from '@/components/cards/DetailedItemCard';
import { NewWorkoutCard } from '@/components/cards/NewWorkoutCard';
import { SelectedExerciseCard } from '@/components/cards/SelectedExerciseCard';
import { WorkoutCard } from '@/components/cards/WorkoutCard';
import { WorkoutStatCard } from '@/components/cards/WorkoutStatCard';
import { WorkoutSummaryStatsCard } from '@/components/cards/WorkoutSummaryStatsCard';
import { useTheme } from '@/hooks/useTheme';

const meta = { title: 'Cards/Workout' } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

function NewWorkoutCardPreview() {
  const theme = useTheme();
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
}

export const FeaturedWorkoutExample: Story = {
  render: (_args) => (
    <WorkoutCard
      name="Push Day"
      lastCompleted="2026-01-08"
      exerciseCount={5}
      duration="45 mins"
      variant="featured"
      onStart={fn()}
      onMore={fn()}
    />
  ),
};

export const WorkoutStatsExample: Story = {
  render: (_args) => <WorkoutStatCard title="Total Workouts" value={120} />,
};

export const WorkoutCardExample: Story = {
  render: (_args) => (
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
  ),
};

export const UpNextExerciseExample: Story = {
  render: (_args) => (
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
  ),
};

export const SelectedExerciseExample: Story = {
  render: (_args) => (
    <SelectedExerciseCard
      exerciseName="Barbell Bench Press"
      exerciseCategory="Chest"
      exerciseType="Compound"
      onChange={fn()}
    />
  ),
};

export const NewWorkoutCardExample: Story = {
  render: (_args) => <NewWorkoutCardPreview />,
};

export const WorkoutSummaryStatsExample: Story = {
  render: (_args) => (
    <WorkoutSummaryStatsCard
      totalTime="45 min"
      volume="2,400"
      volumeUnit="kg"
      personalRecords={3}
    />
  ),
};

export const ChatWorkoutExample: Story = {
  render: (_args) => (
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
  ),
};

export const ChatWorkoutCompletedExample: Story = {
  render: (_args) => (
    <View style={{ gap: 16 }}>
      <ChatWorkoutCompletedCard
        workoutName="Push Day"
        volume="2,450 kg"
        duration="45m"
        personalRecords={3}
        onViewDetails={fn()}
      />
      <ChatWorkoutCompletedCard
        workoutName="Leg Day"
        volume="3,120 kg"
        duration="1h 5m"
        personalRecords={0}
        onViewDetails={fn()}
      />
    </View>
  ),
};
