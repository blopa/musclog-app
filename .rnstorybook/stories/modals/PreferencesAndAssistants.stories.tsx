import type { Meta, StoryObj } from '@storybook/react-native';
import { TextInput } from 'platework/src/components/TextInput';
import { type ComponentProps, useState } from 'react';
import { Text, View } from 'react-native';
import { action } from 'storybook/actions';

import { AIBehaviorSettingsModal as AIBehaviorSettingsComponent } from '@/components/modals/AIBehaviorSettingsModal';
import { AiContextSheet as AiContextSheetComponent } from '@/components/modals/AiContextSheet';
import { AiCustomPromptEditModal as AiCustomPromptEditComponent } from '@/components/modals/AiCustomPromptEditModal';
import { AiCustomPromptsModal as AiCustomPromptsComponent } from '@/components/modals/AiCustomPromptsModal';
import { HistoryPickerField as HistoryPickerFieldComponent } from '@/components/modals/aiHistorySettings';
import { AILabelContextModal as AILabelContextComponent } from '@/components/modals/AILabelContextModal';
import { AINotConfiguredModal as AINotConfiguredComponent } from '@/components/modals/AINotConfiguredModal';
import {
  AINutritionTrackingContextModal as AINutritionContextComponent,
  type NutritionContextValue,
} from '@/components/modals/AINutritionTrackingContextModal';
import { AiProviderConsentModal as AiProviderConsentComponent } from '@/components/modals/AiProviderConsentModal';
import { AISettingsModal as AISettingsComponent } from '@/components/modals/AISettingsModal';
import { AssistantFilesSheet as AssistantFilesComponent } from '@/components/modals/AssistantFilesSheet';
import { BasicSettingsModal as BasicSettingsComponent } from '@/components/modals/BasicSettingsModal';
import { CoachModal as CoachComponent } from '@/components/modals/CoachModal';
import { CoachQuickSettingsModal as CoachQuickSettingsComponent } from '@/components/modals/CoachQuickSettingsModal';
import { CustomCoachPersonaModal as CustomCoachPersonaComponent } from '@/components/modals/CustomCoachPersonaModal';
import { CycleContextModal as CycleContextComponent } from '@/components/modals/CycleContextModal';
import { CyclePortabilityModal as CyclePortabilityComponent } from '@/components/modals/CyclePortabilityModal';
import { CycleSettingsModal as CycleSettingsComponent } from '@/components/modals/CycleSettingsModal';
import { DataSettingsModal as DataSettingsComponent } from '@/components/modals/DataSettingsModal';
import { EditFitnessDetailsModal as EditFitnessDetailsComponent } from '@/components/modals/EditFitnessDetailsModal';
import { EditPersonalInfoModal as EditPersonalInfoComponent } from '@/components/modals/EditPersonalInfoModal';
import { HealthSettingsModal as HealthSettingsComponent } from '@/components/modals/HealthSettingsModal';
import { NutritionSettingsModal as NutritionSettingsComponent } from '@/components/modals/NutritionSettingsModal';
import { PrivacySettingsModal as PrivacySettingsComponent } from '@/components/modals/PrivacySettingsModal';

import { finishModal, modalStory } from './ModalStoryHost';

const meta = { title: 'Modals/Preferences and assistants' } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

export const NutritionSettingsModal: Story = modalStory(
  'food and nutrition settings',
  (onClose) => <NutritionSettingsComponent visible onClose={onClose} />
);

export const AIBehaviorSettingsModal: Story = modalStory('AI behavior', (onClose) => (
  <AIBehaviorSettingsComponent visible onClose={onClose} />
));

function ContextSheetExample({ onClose }: { onClose: () => void }) {
  const [note, setNote] = useState('Homemade lunch with no added oil');
  return (
    <AiContextSheetComponent
      visible
      title="Meal context"
      applyLabel="Apply details"
      onClose={onClose}
      onApply={() => finishModal(onClose, 'Apply context')(note)}
    >
      <Text className="text-sm text-text-secondary">Optional context for this estimate.</Text>
      <TextInput label="Context" value={note} onChangeText={setNote} multiline numberOfLines={3} />
    </AiContextSheetComponent>
  );
}

export const AiContextSheet: Story = modalStory('AI context sheet', (onClose) => (
  <ContextSheetExample onClose={onClose} />
));

export const AiCustomPromptEditModal: Story = modalStory('new custom prompt', (onClose) => (
  <AiCustomPromptEditComponent visible onClose={onClose} />
));

export const AiCustomPromptsModal: Story = modalStory('custom prompts', (onClose) => (
  <AiCustomPromptsComponent visible onClose={onClose} />
));

function HistoryFieldExample() {
  const [nutrition, setNutrition] =
    useState<ComponentProps<typeof HistoryPickerFieldComponent>['value']>('30');
  const [workouts, setWorkouts] =
    useState<ComponentProps<typeof HistoryPickerFieldComponent>['value']>('7');
  return (
    <View className="gap-3">
      <HistoryPickerFieldComponent
        kind="nutrition"
        value={nutrition}
        onChange={(value) => {
          setNutrition(value);
          action('Nutrition history changed')(value);
        }}
      />
      <HistoryPickerFieldComponent
        kind="workout"
        value={workouts}
        onChange={(value) => {
          setWorkouts(value);
          action('Workout history changed')(value);
        }}
      />
    </View>
  );
}

export const HistoryPickerField: Story = { render: (_args) => <HistoryFieldExample /> };

function LabelContextExample({ onClose }: { onClose: () => void }) {
  const [unit, setUnit] =
    useState<ComponentProps<typeof AILabelContextComponent>['labelEnergy']['unit']>('kcal');
  return (
    <AILabelContextComponent
      visible
      initialNote="Nutrition label is per 100 g, not per package."
      onClose={onClose}
      onApply={finishModal(onClose, 'Apply label context')}
      labelEnergy={{ unit, onChange: setUnit }}
    />
  );
}

export const AILabelContextModal: Story = modalStory('label context', (onClose) => (
  <LabelContextExample onClose={onClose} />
));

export const AINotConfiguredModal: Story = modalStory('AI not configured', (onClose) => (
  <AINotConfiguredComponent
    visible
    onClose={onClose}
    onOpenAISettings={finishModal(onClose, 'Open AI settings')}
  />
));

export const AINotConfiguredLocal: Story = modalStory('local model not ready', (onClose) => (
  <AINotConfiguredComponent
    visible
    variant="localNotReady"
    onClose={onClose}
    onOpenAISettings={finishModal(onClose, 'Open AI settings')}
  />
));

function NutritionContextExample({ onClose }: { onClose: () => void }) {
  const [value, setValue] = useState<NutritionContextValue>({
    description: 'Chicken and rice bowl, sauce on the side',
    tags: [],
  });
  return (
    <AINutritionContextComponent
      visible
      value={value}
      onChange={setValue}
      onClose={onClose}
      onApply={finishModal(onClose, 'Apply nutrition context')}
    />
  );
}

export const AINutritionTrackingContextModal: Story = modalStory('nutrition context', (onClose) => (
  <NutritionContextExample onClose={onClose} />
));

export const AiProviderConsentModal: Story = modalStory('AI provider consent', (onClose) => (
  <AiProviderConsentComponent
    provider="openai"
    onClose={onClose}
    onConfirm={finishModal(onClose, 'Accept provider consent')}
  />
));

export const AiProviderConsentFreeTier: Story = modalStory('free tier consent', (onClose) => (
  <AiProviderConsentComponent
    provider="gateway"
    onClose={onClose}
    onConfirm={finishModal(onClose, 'Accept free tier terms')}
  />
));

export const AISettingsModal: Story = modalStory('AI settings', (onClose) => (
  <AISettingsComponent visible onClose={onClose} />
));

export const PrivacySettingsModal: Story = modalStory('privacy settings', (onClose) => (
  <PrivacySettingsComponent visible onClose={onClose} />
));

export const HealthSettingsModal: Story = modalStory('health settings', (onClose) => (
  <HealthSettingsComponent visible onClose={onClose} />
));

export const AssistantFilesSheet: Story = modalStory('assistant files', (onClose) => (
  <AssistantFilesComponent visible onClose={onClose} />
));

export const BasicSettingsModal: Story = modalStory('basic settings', (onClose) => (
  <BasicSettingsComponent visible onClose={onClose} />
));

export const CoachModal: Story = modalStory('coach', (onClose) => (
  <CoachComponent
    visible
    onClose={onClose}
    onOpenMyMeals={action('Open my meals')}
    initialComposerText="How did my strength training go this week?"
  />
));

export const CoachQuickSettingsModal: Story = modalStory('coach quick settings', (onClose) => (
  <CoachQuickSettingsComponent visible onClose={onClose} />
));

export const CustomCoachPersonaModal: Story = modalStory('custom coach persona', (onClose) => (
  <CustomCoachPersonaComponent visible onClose={onClose} />
));

export const CycleContextModal: Story = modalStory('cycle context', (onClose) => (
  <CycleContextComponent visible onClose={onClose} context={null} />
));

export const CyclePortabilityModal: Story = modalStory('cycle portability', (onClose) => (
  <CyclePortabilityComponent visible onClose={onClose} />
));

export const CycleSettingsModal: Story = modalStory('cycle settings', (onClose) => (
  <CycleSettingsComponent visible onClose={onClose} />
));

export const DataSettingsModal: Story = modalStory('data settings', (onClose) => (
  <DataSettingsComponent visible onClose={onClose} />
));

export const EditFitnessDetailsModal: Story = modalStory('fitness details', (onClose) => (
  <EditFitnessDetailsComponent
    visible
    initialData={{
      units: 'metric',
      weight: '70',
      height: '168',
      weightGoal: 'maintain',
      fitnessGoal: 'strength',
      activityLevel: 1.5,
      gender: 'female',
      experience: 'intermediate',
    }}
    onClose={onClose}
    onSave={finishModal(onClose, 'Save fitness details')}
  />
));

export const EditPersonalInfoModal: Story = modalStory('personal info', (onClose) => (
  <EditPersonalInfoComponent
    visible
    initialData={{
      fullName: 'Alex Example',
      email: 'alex@example.invalid',
      dob: '1997-05-07',
      gender: 'other',
      handedness: 'right',
    }}
    onClose={onClose}
    onSave={finishModal(onClose, 'Save personal information')}
  />
));
