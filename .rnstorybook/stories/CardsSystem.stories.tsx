// System, settings, and general-purpose card examples rendered in isolation.
import type { Meta, StoryObj } from '@storybook/react-native';
import { Bell, Sparkles, Trophy } from 'lucide-react-native';
import { useState } from 'react';
import { Text, View } from 'react-native';
import { fn } from 'storybook/test';

import { DateTimeSelectorCard } from '@/components/cards/DateTimeSelectorCard';
import { GenericCard } from '@/components/cards/GenericCard';
import { InfoCard } from '@/components/cards/InfoCard';
import { LegalLinksCard } from '@/components/cards/LegalLinksCard';
import { MoodSelectorCard } from '@/components/cards/MoodSelectorCard';
import { NotificationCard } from '@/components/cards/NotificationCard';
import { SettingsCard } from '@/components/cards/SettingsCard';
import { ListGroup } from '@/components/theme/ListGroup';
import { useTheme } from '@/hooks/useTheme';

const meta = { title: 'Cards/System' } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

function NotificationsPreview() {
  const theme = useTheme();
  return (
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
  );
}

function SettingsPreview() {
  const theme = useTheme();
  return (
    <ListGroup>
      <SettingsCard
        icon={<Sparkles size={theme.iconSize.xl} color={theme.colors.accent.primary} />}
        title="Settings"
        subtitle="Manage your app settings."
        onPress={fn()}
      />
    </ListGroup>
  );
}

function GenericCardPreview() {
  const theme = useTheme();
  return (
    <View style={{ gap: 16 }}>
      <GenericCard variant="flat">
        <View className="p-4">
          <Text className="text-lg font-semibold text-text-primary">Flat</Text>
          <Text className="mt-2 text-sm text-text-secondary">
            background.card + an ink/5 hairline, no shadow. The default — use for almost every card.
          </Text>
        </View>
      </GenericCard>
      <GenericCard variant="raised">
        <View className="p-4">
          <Text className="text-lg font-semibold text-text-primary">Raised</Text>
          <Text className="mt-2 text-sm text-text-secondary">
            background.cardElevated + the same hairline + shadows.md. Reserve for the one emphasis
            card on a screen.
          </Text>
        </View>
      </GenericCard>
      <GenericCard variant="hero">
        <View className="p-4">
          <Text className="text-lg font-semibold" style={{ color: theme.colors.colorfulCard.ink }}>
            Hero
          </Text>
          <Text className="mt-2 text-sm" style={{ color: theme.colors.colorfulCard.inkSecondary }}>
            The colorfulCard fill. Reserved for DailySummaryCard — do not add a second consumer
            without updating docs/DESIGN.md.
          </Text>
        </View>
      </GenericCard>
      <GenericCard isPressable onPress={fn()}>
        <View className="p-4">
          <Text className="text-lg font-semibold text-text-primary">Pressable</Text>
          <Text className="mt-2 text-sm text-text-secondary">
            Any variant can be pressable; feedback is a scale-down only.
          </Text>
        </View>
      </GenericCard>
      <View className="flex-row gap-3">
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
}

function MoodSelectorPreview() {
  const [mood, setMood] = useState(3);
  return <MoodSelectorCard value={mood} onChange={setMood} />;
}

export const NotificationsExample: Story = {
  render: (_args) => <NotificationsPreview />,
};

export const SettingsExample: Story = {
  render: (_args) => <SettingsPreview />,
};

export const InfoCardExample: Story = {
  render: (_args) => (
    <View style={{ gap: 16 }}>
      <InfoCard
        variant="accent"
        icon={Sparkles}
        label="AI Insight"
        message="Based on your recent workouts, consider increasing protein intake by 10g for better recovery."
        onDismiss={fn()}
      />
      <InfoCard
        variant="warning"
        icon={Bell}
        label="Reminder"
        message="Don't forget to log your workout today!"
        size="sm"
      />
      <InfoCard
        variant="success"
        icon={Trophy}
        label="Achievement"
        message="You've completed 5 workouts this week! Keep it up!"
        size="xs"
        inlineLabel={true}
      />
    </View>
  ),
};

export const DateTimeSelectorExample: Story = {
  render: (_args) => (
    <View style={{ gap: 16 }}>
      <DateTimeSelectorCard
        type="date"
        value={new Date()}
        onEdit={fn()}
        label="Workout Date"
        formattedValue="January 15, 2026"
      />
      <DateTimeSelectorCard
        type="time"
        value={new Date()}
        onEdit={fn()}
        label="Workout Time"
        formattedValue="6:00 PM"
      />
    </View>
  ),
};

export const GenericCardExample: Story = {
  render: (_args) => <GenericCardPreview />,
};

export const LegalLinksExample: Story = {
  render: (_args) => <LegalLinksCard />,
};

export const MoodSelectorExample: Story = {
  render: (_args) => <MoodSelectorPreview />,
};
