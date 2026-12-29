// System, settings, and general-purpose card examples rendered in isolation.
import type { Meta, StoryObj } from '@storybook/react-native';
import { Bell, Sparkles, Trophy } from 'lucide-react-native';
import { GenericCard } from 'platework/src/components/GenericCard';
import { InfoCard } from 'platework/src/components/InfoCard';
import { ListGroup } from 'platework/src/components/ListGroup';
import { SettingsCard } from 'platework/src/components/SettingsCard';
import { useState } from 'react';
import { Text, View } from 'react-native';
import { fn } from 'storybook/test';

import { LegalLinksCard } from '@/components/cards/LegalLinksCard';
import { MoodSelectorCard } from '@/components/cards/MoodSelectorCard';
import { useTheme } from '@/hooks/useTheme';

const meta = { title: 'Cards/System' } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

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

export const GenericCardExample: Story = {
  render: (_args) => <GenericCardPreview />,
};

export const LegalLinksExample: Story = {
  render: (_args) => <LegalLinksCard />,
};

export const MoodSelectorExample: Story = {
  render: (_args) => <MoodSelectorPreview />,
};
