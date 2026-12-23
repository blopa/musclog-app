import type { Meta, StoryObj } from '@storybook/react-native';
import { AlertCircle, Dumbbell, Utensils, WifiOff } from 'lucide-react-native';
import { useState } from 'react';
import { Text, View } from 'react-native';
import { fn } from 'storybook/test';

import { AnimatedContent } from '@/components/theme/AnimatedContent';
import { Button } from '@/components/theme/Button';
import { EmptyStateCard } from '@/components/theme/EmptyStateCard';
import { ErrorStateCard } from '@/components/theme/ErrorStateCard';
import { MacrosPizzaChart } from '@/components/theme/MacrosPizzaChart';
import { PageIndicators } from '@/components/theme/PageIndicators';
import { QuoteCallout } from '@/components/theme/QuoteCallout';
import { SkeletonControl } from '@/components/theme/SkeletonControl';
import { SkeletonCrossfade } from '@/components/theme/SkeletonCrossfade';
import { SkeletonLoader } from '@/components/theme/SkeletonLoader';
import { SkinTag } from '@/components/theme/SkinTag';

const meta = { title: 'Theme/Feedback and loading' } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

function AnimatedExample() {
  const [revision, setRevision] = useState(0);
  return (
    <View style={{ gap: 16 }}>
      <Button label="Replay entrance" onPress={() => setRevision((n) => n + 1)} />
      <AnimatedContent key={revision}>
        <View className="rounded-control bg-bg-card p-4">
          <Text className="font-semibold text-text-primary">Workout completed</Text>
          <Text className="text-text-secondary">The content fades and slides into place.</Text>
        </View>
      </AnimatedContent>
    </View>
  );
}

export const AnimatedEntrance: Story = { render: (_args) => <AnimatedExample /> };

export const EmptyWorkouts: Story = {
  render: (_args) => (
    <EmptyStateCard
      icon={Dumbbell}
      title="No workouts yet"
      description="Your fitness journey starts with your first rep. Plan your routine and track your progress here."
      buttonLabel="Create your first workout"
      buttonVariant="gradientCta"
      onButtonPress={fn()}
    />
  ),
};
export const EmptyDiary: Story = {
  render: (_args) => (
    <EmptyStateCard
      icon={Utensils}
      title="No food logged"
      description="Log a meal to see your daily nutrition."
      buttonLabel="Log your meal"
      onButtonPress={fn()}
    />
  ),
};
export const EmptyBare: Story = {
  render: (_args) => (
    <EmptyStateCard
      icon={Dumbbell}
      title="Nothing to show"
      description="Your training history will appear here."
      buttonLabel="Start a workout"
      onButtonPress={fn()}
      bare
    />
  ),
};
export const ErrorRetry: Story = {
  render: (_args) => (
    <ErrorStateCard
      icon={WifiOff}
      title="Couldn't load workouts"
      description="Check your connection and try again."
      buttonLabel="Try again"
      onButtonPress={fn()}
    />
  ),
};
export const ErrorWithoutAction: Story = {
  render: (_args) => (
    <ErrorStateCard
      icon={AlertCircle}
      title="Something went wrong"
      description="This item could not be opened."
    />
  ),
};

export const MacroChart: StoryObj<typeof MacrosPizzaChart> = {
  args: { protein: 160, carbs: 240, fats: 70, fiber: 25, size: 200, showInsight: true },
  render: (args) => <MacrosPizzaChart {...args} />,
};
export const MacroChartEmpty: Story = {
  render: (_args) => (
    <MacrosPizzaChart protein={0} carbs={0} fats={0} showInsight={false} size={160} />
  ),
};

function PageIndicatorsExample() {
  const [page, setPage] = useState(0);
  return (
    <View style={{ gap: 16 }}>
      <Text className="text-center text-text-primary">Page {page + 1} of 5</Text>
      <PageIndicators totalPages={5} currentPage={page} />
      <View style={{ flexDirection: 'row', gap: 12 }}>
        <Button
          label="Previous"
          width="flex-1"
          variant="outline"
          onPress={() => setPage((n) => Math.max(0, n - 1))}
        />
        <Button label="Next" width="flex-1" onPress={() => setPage((n) => Math.min(4, n + 1))} />
      </View>
    </View>
  );
}

export const Pagination: Story = { render: (_args) => <PageIndicatorsExample /> };

export const Quote: StoryObj<typeof QuoteCallout> = {
  args: { text: 'Consistency matters more than perfection. One workout at a time.' },
  render: (args) => <QuoteCallout {...args} />,
};

export const ControlPlaceholder: Story = {
  render: (_args) => (
    <SkeletonControl sizedBy={<Button label="Continue to your workout" width="full" />}>
      <SkeletonLoader height={20} width="65%" />
    </SkeletonControl>
  ),
};

function CrossfadeDemo() {
  const [loading, setLoading] = useState(true);
  return (
    <View style={{ gap: 16 }}>
      <Button
        label={loading ? 'Show loaded content' : 'Restart loading'}
        onPress={() => setLoading((v) => !v)}
      />
      <SkeletonCrossfade
        isLoading={loading}
        skeleton={
          <View style={{ gap: 8 }}>
            <SkeletonLoader width="70%" height={20} />
            <SkeletonLoader width="100%" height={72} />
          </View>
        }
      >
        <View className="rounded-control bg-bg-card p-4">
          <Text className="font-semibold text-text-primary">Workout today</Text>
          <Text className="text-text-secondary">4 exercises · 25 minutes</Text>
        </View>
      </SkeletonCrossfade>
    </View>
  );
}

export const LoadingCrossfade: Story = { render: (_args) => <CrossfadeDemo /> };

export const Tags: Story = {
  render: (_args) => (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
      <SkinTag
        label="New"
        tone="highlight"
        className="rounded-tag bg-bg-card px-3 py-2"
        textClassName="text-text-primary font-semibold"
      />
      <SkinTag
        label="Personal record"
        tone="primary"
        displayFontOnPlated
        className="rounded-tag bg-bg-card px-3 py-2"
        textClassName="text-text-primary"
      />
      <SkinTag
        label="Unavailable"
        tone="error"
        className="rounded-tag bg-bg-card px-3 py-2"
        textClassName="text-text-primary"
      />
    </View>
  ),
};
