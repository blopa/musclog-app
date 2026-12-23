import type { Meta, StoryObj } from '@storybook/react-native';
import { useState } from 'react';
import { Text } from 'react-native';
import { action } from 'storybook/actions';

import { NutritionGoalsModal } from '@/components/modals/NutritionGoalsModal';
import { NutritionGoalsTabContent } from '@/components/modals/NutritionGoalsTabContent';
import { PeriodLogModal } from '@/components/modals/PeriodLogModal';
import { VoiceBodyFatSheet } from '@/components/modals/VoiceBodyFatSheet';
import { VoiceCommandModal } from '@/components/modals/VoiceCommandModal';
import { VoiceConfirmSheet } from '@/components/modals/VoiceConfirmSheet';
import { VoiceDayField } from '@/components/modals/VoiceDayField';
import { VoiceMeasurementSheet } from '@/components/modals/VoiceMeasurementSheet';
import { VoiceNumberSheet } from '@/components/modals/VoiceNumberSheet';
import { VoiceTranscriptModal } from '@/components/modals/VoiceTranscriptModal';
import { VoiceWeightSheet } from '@/components/modals/VoiceWeightSheet';

import { DAY, finishModal, finishModalAsync, modalStory, recordModalAsync } from './ModalStoryHost';

const meta = { title: 'Modals/Goals, cycle and voice' } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

export const NutritionGoals: Story = modalStory('nutrition goals', (close) => (
  <NutritionGoalsModal
    visible
    onClose={close}
    onSave={finishModal(close, 'Save nutrition goals')}
    initialGoals={{
      totalCalories: 2200,
      protein: 160,
      carbs: 250,
      fats: 64,
      fiber: 30,
      eatingPhase: 'maintain',
    }}
  />
));
export const NutritionGoalsHistory: Story = {
  render: (_args) => (
    <NutritionGoalsTabContent
      visible
      onEditGoal={action('Edit goal')}
      onCreateGoal={action('Create goal')}
      onDeleteGoal={action('Delete goal')}
      onRegenerateCheckins={action('Regenerate check-ins')}
      isRegenerating={false}
    />
  ),
};
export const PeriodLog: Story = modalStory('log menstrual period', (close) => (
  <PeriodLogModal visible onClose={close} initialDate={DAY} />
));
export const VoiceBodyFat: Story = modalStory('voice body-fat confirmation', (close) => (
  <VoiceBodyFatSheet bodyFat={{ kind: 'logBodyFat', day: DAY, percentage: 22.5 }} onClose={close} />
));
export const VoiceCommand: Story = modalStory('voice command action picker', (close) => (
  <VoiceCommandModal
    state={{
      kind: 'pick',
      transcript: 'Log my weight',
      offered: ['log_weight', 'log_body_fat', 'ask_coach'],
    }}
    onCancel={close}
    onAskCoach={finishModal(close, 'Ask coach')}
    onPickTool={finishModal(close, 'Pick voice tool')}
    onLogMeal={finishModalAsync(close, 'Log meal')}
    onPickWorkout={finishModal(close, 'Pick workout')}
    onSaved={finishModal(close, 'Saved voice command')}
    onFlowClose={close}
  />
));
export const VoiceCommandWorking: Story = modalStory('voice command working', (close) => (
  <VoiceCommandModal
    state={{ kind: 'working', transcript: 'Log chicken and rice for lunch' }}
    onCancel={close}
    onAskCoach={finishModal(close, 'Ask coach')}
    onPickTool={finishModal(close, 'Pick voice tool')}
    onLogMeal={finishModalAsync(close, 'Log meal')}
    onPickWorkout={finishModal(close, 'Pick workout')}
    onSaved={finishModal(close, 'Saved voice command')}
    onFlowClose={close}
  />
));
export const VoiceConfirm: Story = modalStory('voice confirmation sheet', (close) => (
  <VoiceConfirmSheet
    kind="logWeight"
    day={DAY}
    write={recordModalAsync('Write voice weight')}
    savedMessage="Weight recorded"
    saveErrorMessage="Unable to save weight"
    errorContext="storybook"
    onClose={close}
  >
    <Text className="text-text-primary">Confirm the recorded weight of 74 kg.</Text>
  </VoiceConfirmSheet>
));
function DayExample() {
  const [day, setDay] = useState(DAY);
  return (
    <VoiceDayField
      day={day}
      onChange={(next) => {
        action('Change voice day')(next.toISOString());
        setDay(next);
      }}
    />
  );
}

export const VoiceDateField: Story = { render: (_args) => <DayExample /> };
export const VoiceMeasurement: Story = modalStory('voice measurement confirmation', (close) => (
  <VoiceMeasurementSheet
    measurement={{
      kind: 'logMeasurement',
      day: DAY,
      entries: [
        { type: 'waist', cm: 78.5 },
        { type: 'hips', cm: 96 },
      ],
    }}
    onClose={close}
  />
));
export const VoiceNumber: Story = modalStory('voice number input', (close) => (
  <VoiceNumberSheet
    kind="logBodyFat"
    day={DAY}
    initial={22.5}
    fractionDigits={1}
    max={100}
    fieldLabel="Body fat"
    unitLabel="%"
    savedMessage="Body fat recorded"
    saveErrorMessage="Unable to save"
    errorContext="storybook"
    save={recordModalAsync('Save voice number')}
    onClose={close}
  />
));
export const VoiceTranscript: Story = modalStory('voice transcript', (close) => (
  <VoiceTranscriptModal
    outcome={{ kind: 'text', text: 'I weighed 74 kilograms this morning' }}
    onClose={close}
    onDownloadLanguage={action('Download speech language')}
    onAllowBrowser={action('Allow browser speech')}
  />
));
export const VoiceTranscriptFailure: Story = modalStory('voice transcript unavailable', (close) => (
  <VoiceTranscriptModal
    outcome={{ kind: 'failure', failure: 'unavailable' }}
    onClose={close}
    onDownloadLanguage={action('Download speech language')}
    onAllowBrowser={action('Allow browser speech')}
  />
));
export const VoiceWeight: Story = modalStory('voice weight confirmation', (close) => (
  <VoiceWeightSheet weighIn={{ kind: 'logWeight', day: DAY, weightKg: 74.2 }} onClose={close} />
));
