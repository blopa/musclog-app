import type { Meta, StoryObj } from '@storybook/react-native';
import { type ReactNode, useEffect, useSyncExternalStore } from 'react';
import { fn } from 'storybook/test';

import { sampleGoal } from '@/.rnstorybook/fixtures/cardNutritionData';
import { PreviewClock } from '@/.rnstorybook/fixtures/previewClock';
import {
  readPreviewSettings,
  setPreviewSetting,
  subscribePreviewSettings,
} from '@/.rnstorybook/fixtures/settings';
import { CaloriesBurnedCard } from '@/components/cards/CaloriesBurnedCard';
import { CurrentExerciseGoalCard } from '@/components/cards/CurrentExerciseGoalCard';
import { HelpAndFeedbackCard } from '@/components/cards/HelpAndFeedbackCard';
import { HomeMoodPrompt } from '@/components/cards/HomeMoodPrompt';
import { HomeSupplementPrompt } from '@/components/cards/HomeSupplementPrompt';
import { HomeWaterPrompt } from '@/components/cards/HomeWaterPrompt';
import { WhatsNewCard } from '@/components/cards/WhatsNewCard';

export default { title: 'Cards/Live previews' } satisfies Meta;
type Story = StoryObj;

function PromptSettings({ children, mood }: { children: ReactNode; mood: boolean }) {
  const current = useSyncExternalStore(
    subscribePreviewSettings,
    readPreviewSettings,
    readPreviewSettings
  );
  useEffect(() => {
    const previous = readPreviewSettings();
    setPreviewSetting('showDailyMoodPrompt', mood);
    setPreviewSetting('showDailySupplementPrompt', true);
    setPreviewSetting('showDailyWaterPrompt', true);
    return () => {
      setPreviewSetting('showDailyMoodPrompt', previous.showDailyMoodPrompt);
      setPreviewSetting('showDailySupplementPrompt', previous.showDailySupplementPrompt);
      setPreviewSetting('showDailyWaterPrompt', previous.showDailyWaterPrompt);
    };
  }, [mood]);

  const ready =
    current.showDailyMoodPrompt === mood &&
    current.showDailySupplementPrompt === true &&
    current.showDailyWaterPrompt === true;
  return ready ? children : null;
}

export const CaloriesBurned: Story = { render: () => <CaloriesBurnedCard /> };
export const CurrentExerciseGoal: Story = {
  render: () => (
    <CurrentExerciseGoalCard goal={sampleGoal} onEdit={fn()} onDelete={fn()} onViewDetails={fn()} />
  ),
};
export const HelpAndFeedback: Story = { render: () => <HelpAndFeedbackCard /> };
export const MoodPrompt: Story = {
  render: () => (
    <PromptSettings mood>
      <HomeMoodPrompt onVisibilityChange={fn()} />
    </PromptSettings>
  ),
};
export const SupplementPrompt: Story = {
  render: () => (
    <PromptSettings mood={false}>
      <HomeSupplementPrompt />
    </PromptSettings>
  ),
};
export const WaterPrompt: Story = {
  render: () => {
    const evening = new Date();
    evening.setHours(21, 0, 0, 0);
    return (
      <PreviewClock now={evening.valueOf()}>
        <PromptSettings mood={false}>
          <HomeWaterPrompt tdee={2200} onVisibilityChange={fn()} />
        </PromptSettings>
      </PreviewClock>
    );
  },
};
export const WhatsNew: Story = { render: () => <WhatsNewCard /> };
