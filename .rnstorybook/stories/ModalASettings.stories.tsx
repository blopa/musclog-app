import type { Meta, StoryObj } from '@storybook/react-native';
import { type ComponentProps, useState } from 'react';
import { Text, View } from 'react-native';
import { action } from 'storybook/actions';

import { AdvancedSettingsModal as AdvancedSettingsComponent } from '@/components/modals/AdvancedSettingsModal';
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
import { AppLockSettingsModal as AppLockSettingsComponent } from '@/components/modals/AppLockSettingsModal';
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
import { TextInput } from '@/components/theme/TextInput';

import { finishModalA, modalAStory } from './ModalAStorySupport';

const meta = { title: 'Modals/Preferences and assistants' } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

export const AdvancedSettingsModal: Story = modalAStory('advanced settings', (onClose) => (
  <AdvancedSettingsComponent visible onClose={onClose} />
));

export const AIBehaviorSettingsModal: Story = modalAStory('AI behavior', (onClose) => (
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
      onApply={() => finishModalA(onClose, 'Apply context')(note)}
    >
      <Text className="text-sm text-text-secondary">Optional context for this estimate.</Text>
      <TextInput label="Context" value={note} onChangeText={setNote} multiline numberOfLines={3} />
    </AiContextSheetComponent>
  );
}

export const AiContextSheet: Story = modalAStory('AI context sheet', (onClose) => (
  <ContextSheetExample onClose={onClose} />
));

export const AiCustomPromptEditModal: Story = modalAStory('new custom prompt', (onClose) => (
  <AiCustomPromptEditComponent visible onClose={onClose} />
));

export const AiCustomPromptsModal: Story = modalAStory('custom prompts', (onClose) => (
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
      onApply={finishModalA(onClose, 'Apply label context')}
      labelEnergy={{ unit, onChange: setUnit }}
    />
  );
}

export const AILabelContextModal: Story = modalAStory('label context', (onClose) => (
  <LabelContextExample onClose={onClose} />
));

export const AINotConfiguredModal: Story = modalAStory('AI not configured', (onClose) => (
  <AINotConfiguredComponent
    visible
    onClose={onClose}
    onOpenAISettings={finishModalA(onClose, 'Open AI settings')}
  />
));

export const AINotConfiguredLocal: Story = modalAStory('local model not ready', (onClose) => (
  <AINotConfiguredComponent
    visible
    variant="localNotReady"
    onClose={onClose}
    onOpenAISettings={finishModalA(onClose, 'Open AI settings')}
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
      onApply={finishModalA(onClose, 'Apply nutrition context')}
    />
  );
}

export const AINutritionTrackingContextModal: Story = modalAStory(
  'nutrition context',
  (onClose) => <NutritionContextExample onClose={onClose} />
);

export const AiProviderConsentModal: Story = modalAStory('AI provider consent', (onClose) => (
  <AiProviderConsentComponent
    provider="openai"
    onClose={onClose}
    onConfirm={finishModalA(onClose, 'Accept provider consent')}
  />
));

export const AiProviderConsentFreeTier: Story = modalAStory('free tier consent', (onClose) => (
  <AiProviderConsentComponent
    provider="gateway"
    onClose={onClose}
    onConfirm={finishModalA(onClose, 'Accept free tier terms')}
  />
));

export const AISettingsModal: Story = modalAStory('AI settings', (onClose) => (
  <AISettingsComponent visible onClose={onClose} />
));

export const AppLockSettingsModal: Story = modalAStory('app lock settings', (onClose) => (
  <AppLockSettingsComponent visible onClose={onClose} />
));

export const AssistantFilesSheet: Story = modalAStory('assistant files', (onClose) => (
  <AssistantFilesComponent visible onClose={onClose} />
));

export const BasicSettingsModal: Story = modalAStory('basic settings', (onClose) => (
  <BasicSettingsComponent visible onClose={onClose} />
));

export const CoachModal: Story = modalAStory('coach', (onClose) => (
  <CoachComponent
    visible
    onClose={onClose}
    onOpenMyMeals={action('Open my meals')}
    initialComposerText="How did my strength training go this week?"
  />
));

export const CoachQuickSettingsModal: Story = modalAStory('coach quick settings', (onClose) => (
  <CoachQuickSettingsComponent visible onClose={onClose} />
));

export const CustomCoachPersonaModal: Story = modalAStory('custom coach persona', (onClose) => (
  <CustomCoachPersonaComponent visible onClose={onClose} />
));

export const CycleContextModal: Story = modalAStory('cycle context', (onClose) => (
  <CycleContextComponent visible onClose={onClose} context={null} />
));

export const CyclePortabilityModal: Story = modalAStory('cycle portability', (onClose) => (
  <CyclePortabilityComponent visible onClose={onClose} />
));

export const CycleSettingsModal: Story = modalAStory('cycle settings', (onClose) => (
  <CycleSettingsComponent visible onClose={onClose} />
));

export const DataSettingsModal: Story = modalAStory('data settings', (onClose) => (
  <DataSettingsComponent visible onClose={onClose} />
));

export const EditFitnessDetailsModal: Story = modalAStory('fitness details', (onClose) => (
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
    onSave={finishModalA(onClose, 'Save fitness details')}
  />
));

export const EditPersonalInfoModal: Story = modalAStory('personal info', (onClose) => (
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
    onSave={finishModalA(onClose, 'Save personal information')}
  />
));
