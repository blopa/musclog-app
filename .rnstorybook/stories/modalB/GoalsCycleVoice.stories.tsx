import type { Meta, StoryObj } from '@storybook/react-native';
import { useState } from 'react';
import { Text } from 'react-native';
import { fn } from 'storybook/test';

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

import { DAY, ModalPreview } from './ModalPreview';

const meta = { title: 'Modals/Goals, cycle and voice' } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

export const NutritionGoals: Story = {
  render: (_args) => (
    <ModalPreview label="nutrition goals">
      {(close) => (
        <NutritionGoalsModal
          visible
          onClose={close}
          onSave={fn(close)}
          initialGoals={{
            totalCalories: 2200,
            protein: 160,
            carbs: 250,
            fats: 64,
            fiber: 30,
            eatingPhase: 'maintain',
          }}
        />
      )}
    </ModalPreview>
  ),
};
export const NutritionGoalsHistory: Story = {
  render: (_args) => (
    <NutritionGoalsTabContent
      visible
      onEditGoal={fn()}
      onCreateGoal={fn()}
      onDeleteGoal={fn()}
      onRegenerateCheckins={fn()}
      isRegenerating={false}
    />
  ),
};
export const PeriodLog: Story = {
  render: (_args) => (
    <ModalPreview label="log menstrual period">
      {(close) => <PeriodLogModal visible onClose={close} initialDate={DAY} />}
    </ModalPreview>
  ),
};
export const VoiceBodyFat: Story = {
  render: (_args) => (
    <ModalPreview label="voice body-fat confirmation">
      {(close) => (
        <VoiceBodyFatSheet
          bodyFat={{ kind: 'logBodyFat', day: DAY, percentage: 22.5 }}
          onClose={fn(close)}
        />
      )}
    </ModalPreview>
  ),
};
export const VoiceCommand: Story = {
  render: (_args) => (
    <ModalPreview label="voice command action picker">
      {(close) => (
        <VoiceCommandModal
          state={{
            kind: 'pick',
            transcript: 'Log my weight',
            offered: ['log_weight', 'log_body_fat', 'ask_coach'],
          }}
          onCancel={close}
          onAskCoach={fn(close)}
          onPickTool={fn(close)}
          onLogMeal={fn(async () => close())}
          onPickWorkout={fn(close)}
          onSaved={fn(close)}
          onFlowClose={fn(close)}
        />
      )}
    </ModalPreview>
  ),
};
export const VoiceCommandWorking: Story = {
  render: (_args) => (
    <ModalPreview label="voice command working">
      {(close) => (
        <VoiceCommandModal
          state={{ kind: 'working', transcript: 'Log chicken and rice for lunch' }}
          onCancel={close}
          onAskCoach={fn(close)}
          onPickTool={fn(close)}
          onLogMeal={fn(async () => close())}
          onPickWorkout={fn(close)}
          onSaved={fn(close)}
          onFlowClose={fn(close)}
        />
      )}
    </ModalPreview>
  ),
};
export const VoiceConfirm: Story = {
  render: (_args) => (
    <ModalPreview label="voice confirmation sheet">
      {(close) => (
        <VoiceConfirmSheet
          kind="logWeight"
          day={DAY}
          write={fn(async () => undefined)}
          savedMessage="Weight recorded"
          saveErrorMessage="Unable to save weight"
          errorContext="storybook"
          onClose={fn(close)}
        >
          <Text className="text-text-primary">Confirm the recorded weight of 74 kg.</Text>
        </VoiceConfirmSheet>
      )}
    </ModalPreview>
  ),
};
function DayExample() {
  const [day, setDay] = useState(DAY);
  return <VoiceDayField day={day} onChange={fn(setDay)} />;
}

export const VoiceDateField: Story = { render: (_args) => <DayExample /> };
export const VoiceMeasurement: Story = {
  render: (_args) => (
    <ModalPreview label="voice measurement confirmation">
      {(close) => (
        <VoiceMeasurementSheet
          measurement={{
            kind: 'logMeasurement',
            day: DAY,
            entries: [
              { type: 'waist', cm: 78.5 },
              { type: 'hips', cm: 96 },
            ],
          }}
          onClose={fn(close)}
        />
      )}
    </ModalPreview>
  ),
};
export const VoiceNumber: Story = {
  render: (_args) => (
    <ModalPreview label="voice number input">
      {(close) => (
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
          save={fn(async () => undefined)}
          onClose={fn(close)}
        />
      )}
    </ModalPreview>
  ),
};
export const VoiceTranscript: Story = {
  render: (_args) => (
    <ModalPreview label="voice transcript">
      {(close) => (
        <VoiceTranscriptModal
          outcome={{ kind: 'text', text: 'I weighed 74 kilograms this morning' }}
          onClose={close}
          onDownloadLanguage={fn()}
          onAllowBrowser={fn()}
        />
      )}
    </ModalPreview>
  ),
};
export const VoiceTranscriptFailure: Story = {
  render: (_args) => (
    <ModalPreview label="voice transcript unavailable">
      {(close) => (
        <VoiceTranscriptModal
          outcome={{ kind: 'failure', failure: 'unavailable' }}
          onClose={close}
          onDownloadLanguage={fn()}
          onAllowBrowser={fn()}
        />
      )}
    </ModalPreview>
  ),
};
export const VoiceWeight: Story = {
  render: (_args) => (
    <ModalPreview label="voice weight confirmation">
      {(close) => (
        <VoiceWeightSheet
          weighIn={{ kind: 'logWeight', day: DAY, weightKg: 74.2 }}
          onClose={fn(close)}
        />
      )}
    </ModalPreview>
  ),
};
