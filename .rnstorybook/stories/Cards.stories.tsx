import type { Meta, StoryObj } from '@storybook/react-native';
import { CalendarDays, CircleAlert, Dumbbell, Settings, Utensils } from 'lucide-react-native';
import { GenericCard } from 'platework/src/components/GenericCard';
import { IconButton } from 'platework/src/components/IconButton';
import { InfoCard } from 'platework/src/components/InfoCard';
import { ListGroup } from 'platework/src/components/ListGroup';
import { ListRow } from 'platework/src/components/ListRow';
import { ProgressBar } from 'platework/src/components/ProgressBar';
import { ProgressIndicator } from 'platework/src/components/ProgressIndicator';
import { SkeletonLoader } from 'platework/src/components/SkeletonLoader';
import { Text, View } from 'react-native';
import { fn } from 'storybook/test';

const meta = { title: 'Theme/Cards and navigation' } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

export const CardSurfaces: Story = {
  render: (_args) => (
    <View style={{ gap: 14 }}>
      <GenericCard variant="flat">
        <View className="p-4">
          <Text className="text-base font-bold text-text-primary">Today&apos;s progress</Text>
          <Text className="mb-3 text-sm text-text-secondary">3 out of 5 workouts</Text>
          <ProgressBar percent={60} animate={false} />
        </View>
      </GenericCard>
      <InfoCard
        variant="success"
        icon={Dumbbell}
        label="Personal record"
        message="You lifted more than last time."
        onDismiss={fn()}
      />
      <InfoCard
        variant="warning"
        icon={CircleAlert}
        label="Review nutrition"
        message="Calories and macros may not match the label."
      />
    </View>
  ),
};

export const NavigationRows: Story = {
  render: (_args) => (
    <View style={{ gap: 14 }}>
      <ListGroup title="Your settings">
        <ListRow
          title="Workout schedule"
          subtitle="Plan your next session"
          icon={CalendarDays}
          onPress={fn()}
        />
        <ListRow title="Food and nutrition" icon={Utensils} value="Metric" onPress={fn()} />
        <ListRow
          title="A very long translated setting title that needs to wrap on small screens"
          icon={Settings}
          onPress={fn()}
        />
        <ListRow title="Unavailable" disabled icon={Settings} onPress={fn()} />
      </ListGroup>
      <IconButton icon={Settings} accessibilityLabel="Settings" onPress={fn()} />
    </View>
  ),
};

export const Loading: Story = {
  render: (_args) => (
    <View style={{ gap: 14 }}>
      <ProgressIndicator message="Loading nutrition" />
      <GenericCard>
        <View style={{ padding: 16, gap: 12 }}>
          <SkeletonLoader width="70%" height={20} />
          <SkeletonLoader width="100%" height={12} />
          <SkeletonLoader width="50%" height={12} />
        </View>
      </GenericCard>
    </View>
  ),
};
