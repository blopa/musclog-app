import type { Meta, StoryObj } from '@storybook/react-native';
import { useState } from 'react';
import { Platform, Text, View } from 'react-native';
import { action } from 'storybook/actions';

import { AddExerciseModal as AddExerciseComponent } from '@/components/modals/AddExerciseModal';
import { AddExerciseToSessionModal as AddExerciseToSessionComponent } from '@/components/modals/AddExerciseToSessionModal';
import { BleDevicePreviewModal as BleDevicePreviewComponent } from '@/components/modals/BleDevicePreviewModal';
import { BleWorkoutDataModal as BleWorkoutDataComponent } from '@/components/modals/BleWorkoutDataModal';
import { BrowseTemplatesModal as BrowseTemplatesComponent } from '@/components/modals/BrowseTemplatesModal';
import { CreateEditPlanModal as CreateEditPlanComponent } from '@/components/modals/CreateEditPlanModal';
import CreateExerciseComponent from '@/components/modals/CreateExerciseModal';
import CreateWorkoutComponent from '@/components/modals/CreateWorkoutModal';
import { CreateWorkoutOptionsModal as CreateWorkoutOptionsComponent } from '@/components/modals/CreateWorkoutOptionsModal';
import { EditGymModal as EditGymComponent } from '@/components/modals/EditGymModal';
import EditPastWorkoutDataComponent from '@/components/modals/EditPastWorkoutDataModal';
import { EditTemplateExerciseModal as EditTemplateExerciseComponent } from '@/components/modals/EditTemplateExerciseModal';
import EditWorkoutMetadataComponent from '@/components/modals/EditWorkoutMetadataModal';
import { EndWorkoutModal as EndWorkoutComponent } from '@/components/modals/EndWorkoutModal';
import { ExerciseFactChips as ExerciseFactChipsComponent } from '@/components/modals/ExerciseFactChips';
import ExerciseGoalCreationComponent from '@/components/modals/ExerciseGoalCreationModal';
import { ExerciseGoalDetailModal as ExerciseGoalDetailComponent } from '@/components/modals/ExerciseGoalDetailModal';
import { ExercisePickerBrowse as ExercisePickerBrowseComponent } from '@/components/modals/exercisePicker/ExercisePickerBrowse';
import { ExercisePickerCreate as ExercisePickerCreateComponent } from '@/components/modals/exercisePicker/ExercisePickerCreate';
import { useExercisePicker } from '@/components/modals/exercisePicker/useExercisePicker';
import ExercisesComponent from '@/components/modals/ExercisesModal';
import { ExternalWorkoutPlanModal as ExternalWorkoutPlanComponent } from '@/components/modals/ExternalWorkoutPlanModal';
import { SwapTemplateExerciseModal as SwapTemplateExerciseComponent } from '@/components/modals/SwapTemplateExerciseModal';
import { PlanReviewAddModal as PlanReviewAddComponent } from '@/components/planReview/PlanReviewAddModal';
import type ExerciseGoal from '@/database/models/ExerciseGoal';
import type { GymSnapshot } from '@/utils/gym';
import type { TemplateSetDetail } from '@/utils/workout';

import { finishModalA, modalAStory } from './ModalAStorySupport';

const meta = { title: 'Modals/Training and gyms' } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

export const AddExerciseModal: Story = modalAStory('add exercise', (onClose) => (
  <AddExerciseComponent
    visible
    onClose={onClose}
    onAddExercise={finishModalA(onClose, 'Add exercise to workout')}
  />
));

export const AddExerciseToSessionModal: Story = modalAStory(
  'add exercise into session',
  (onClose) => (
    <AddExerciseToSessionComponent
      visible
      workoutLogId="storybook-workout-log"
      onClose={onClose}
      onAdded={finishModalA(onClose, 'Exercise added to synthetic session')}
    />
  )
);

export const BleDevicePreviewModal: Story = modalAStory('Bluetooth device preview', (onClose) => (
  <>
    {Platform.OS === 'web' ? (
      <Text className="text-text-secondary">
        Native-only Bluetooth preview. Open this story on Android or iOS to inspect the actual modal
        with simulated sensor data.
      </Text>
    ) : (
      <BleDevicePreviewComponent visible onClose={onClose} />
    )}
  </>
));

export const BleWorkoutDataModal: Story = modalAStory('Bluetooth workout data', (onClose) => (
  <BleWorkoutDataComponent visible onClose={onClose} />
));

export const BrowseTemplatesModal: Story = modalAStory('browse workout templates', (onClose) => (
  <BrowseTemplatesComponent
    visible
    onClose={onClose}
    onTemplateSelect={finishModalA(onClose, 'Select template')}
  />
));

export const CreateEditPlanModal: Story = modalAStory('create training plan', (onClose) => (
  <CreateEditPlanComponent
    visible
    onClose={onClose}
    onSaved={finishModalA(onClose, 'Save workout plan')}
  />
));

export const CreateExerciseModal: Story = modalAStory('create exercise', (onClose) => (
  <CreateExerciseComponent
    visible
    initialName="Cable shoulder raise"
    onClose={onClose}
    onCreated={finishModalA(onClose, 'Create sample exercise')}
  />
));

export const CreateWorkoutModal: Story = modalAStory('create workout', (onClose) => (
  <CreateWorkoutComponent visible initialTitle="Push Day" onClose={onClose} />
));

export const CreateWorkoutOptionsModal: Story = modalAStory('create workout options', (onClose) => (
  <CreateWorkoutOptionsComponent
    visible
    isAiEnabled
    onClose={onClose}
    onGenerateWithAi={action('Generate workout with AI')}
    onCreateEmptyTemplate={action('Create blank workout')}
    onBrowseTemplates={action('Browse templates')}
    onStartFreeTraining={action('Start free training')}
    onBuildWithExternalAi={action('Build with external AI')}
  />
));

const gym: GymSnapshot = {
  id: 'storybook-gym',
  name: 'Home gym',
  barWeightKg: 20,
  weightIncrementKg: 2.5,
  plates: [
    { weightKg: 20, count: 2 },
    { weightKg: 10, count: 2 },
    { weightKg: 5, count: 2 },
  ],
  equipment: ['barbell', 'dumbbell', 'cable'],
  weightUnit: 'kg',
};

export const EditGymModal: Story = modalAStory('edit gym', (onClose) => (
  <EditGymComponent visible gym={gym} onClose={onClose} />
));

export const CreateFirstGym: Story = modalAStory('first gym', (onClose) => (
  <EditGymComponent visible gym={null} isFirstGym onClose={onClose} />
));

export const EditPastWorkoutDataModal: Story = modalAStory('edit historical sets', (onClose) => (
  <EditPastWorkoutDataComponent
    visible
    workoutId="storybook-workout-log"
    exerciseId="storybook-exercise"
    initialSets={[
      { id: 'sample-1', weight: 60, reps: 12, partialReps: 0, rest: 90, repsInReserve: 3 },
      {
        id: 'sample-2',
        weight: 70,
        reps: 10,
        partialReps: 1,
        rest: 120,
        repsInReserve: 1,
        isPR: true,
      },
      { id: 'sample-3', weight: 70, reps: 8, partialReps: 0, rest: 120, repsInReserve: 0 },
    ]}
    onClose={onClose}
    onSave={finishModalA(onClose, 'Save edited sets')}
  />
));

export const EditWorkoutMetadataModal: Story = modalAStory('edit workout time', (onClose) => (
  <EditWorkoutMetadataComponent
    visible
    initialStartedAt={Date.now() - 3_600_000}
    initialCompletedAt={Date.now()}
    onClose={onClose}
    onSave={finishModalA(onClose, 'Save workout metadata')}
  />
));

export const EndWorkoutModal: Story = modalAStory('finish workout', (onClose) => (
  <EndWorkoutComponent
    visible
    onClose={onClose}
    onFinishAndSave={finishModalA(onClose, 'Finish and save')}
    onFinishAndDiscard={finishModalA(onClose, 'Finish and discard')}
  />
));

export const ExerciseFactChips: Story = {
  render: (_args) => (
    <ExerciseFactChipsComponent
      facts={[
        { caption: 'Equipment', value: 'Cable', tone: 'primary' },
        { caption: 'Mechanic', value: 'Isolation', tone: 'paper' },
        { caption: 'Muscle', value: 'Shoulders', tone: 'yellow' },
      ]}
    />
  ),
};

export const ExerciseGoalCreationModal: Story = modalAStory('create exercise goal', (onClose) => (
  <ExerciseGoalCreationComponent
    visible
    onClose={onClose}
    onSave={finishModalA(onClose, 'Save exercise goal')}
  />
));

// This is a read-only synthetic model snapshot for the real details view.
// Its progress hook reads only the isolated Storybook database.
const exerciseGoal = {
  id: 'storybook-goal',
  exerciseId: null,
  exerciseNameSnapshot: 'Gym sessions',
  goalType: 'consistency',
  targetWeight: null,
  baseline1rm: null,
  targetSessionsPerWeek: 3,
  targetStepsPerDay: null,
  targetDistanceM: null,
  targetDurationS: null,
  targetPaceMsPerM: null,
  targetDate: null,
  notes: 'Three sessions each week',
  effectiveUntil: null,
  createdAt: Date.now() - 604800000,
  updatedAt: Date.now(),
  isActive: true,
} as ExerciseGoal;

export const ExerciseGoalDetailModal: Story = modalAStory('exercise goal progress', (onClose) => (
  <ExerciseGoalDetailComponent
    visible
    goal={exerciseGoal}
    onClose={onClose}
    onDelete={finishModalA(onClose, 'Delete sample goal')}
  />
));

function ExerciseBrowseExample() {
  const picker = useExercisePicker({ visible: true });
  const [selectedId, setSelectedId] = useState<string>();
  return (
    <View className="gap-3">
      <ExercisePickerBrowseComponent
        picker={picker}
        tabsHeading="Browse exercises"
        selectedId={selectedId}
        onSelect={(id) => {
          setSelectedId(id);
          action('Select exercise')(id);
        }}
      />
      <ExercisePickerCreateComponent picker={picker} onCreated={action('Create exercise')} />
    </View>
  );
}

export const ExercisePickerBrowse: Story = { render: (_args) => <ExerciseBrowseExample /> };

function ExerciseCreateExample({ onClose }: { onClose: () => void }) {
  const picker = useExercisePicker({ visible: true, listEnabled: false });
  const [name, setName] = useState<string | null>('Single-arm cable lateral raise');
  return (
    <ExercisePickerCreateComponent
      picker={{
        ...picker,
        newName: name,
        setNewName: (next) => {
          const resolved = typeof next === 'function' ? next(name) : next;
          setName(resolved);
          if (resolved === null) {
            onClose();
          }
        },
      }}
      onCreated={finishModalA(onClose, 'Create exercise from picker')}
    />
  );
}

export const ExercisePickerCreate: Story = modalAStory('create exercise from picker', (onClose) => (
  <ExerciseCreateExample onClose={onClose} />
));

export const ExercisesModal: Story = modalAStory('exercise library', (onClose) => (
  <ExercisesComponent
    visible
    onClose={onClose}
    onSelectExercise={finishModalA(onClose, 'Select exercise')}
  />
));

const workoutPlan = {
  key: 1,
  text: JSON.stringify({
    schema: 'musclog-workout-plan',
    version: 1,
    title: 'Full body starter',
    difficulty: 'beginner',
    workouts: [
      {
        name: 'Full body',
        exercises: [
          {
            exerciseSlug: 'Barbell_Squat',
            sets: 3,
            reps: 10,
            restSeconds: 90,
            notes: 'Controlled descent',
          },
          { exerciseSlug: 'Dumbbell_Bench_Press', sets: 3, reps: 12, restSeconds: 90 },
        ],
      },
    ],
  }),
};

export const ExternalWorkoutPlanModal: Story = modalAStory(
  'external workout plan review',
  (onClose) => (
    <ExternalWorkoutPlanComponent
      visible
      incoming={workoutPlan}
      onClose={onClose}
      onCreated={finishModalA(onClose, 'Create sample workout plan')}
    />
  )
);

export const ExternalWorkoutPlanInstructions: Story = modalAStory(
  'external workout plan',
  (onClose) => <ExternalWorkoutPlanComponent visible onClose={onClose} />
);

function EditTemplateExerciseExample({ onClose }: { onClose: () => void }) {
  const [sets, setSets] = useState<TemplateSetDetail[]>([
    { reps: 10, weight: 40, restTimeAfter: 90, setType: 'warmup' },
    { reps: 8, weight: 60, restTimeAfter: 120 },
  ]);
  return (
    <EditTemplateExerciseComponent
      visible
      exerciseName="Bench Press"
      metadata={{ exerciseId: 'storybook-exercise', sets, isBodyweight: false }}
      units="metric"
      onChangeSets={setSets}
      onChangeProgression={action('Change progression rule')}
      onSwap={action('Swap exercise')}
      onRemove={finishModalA(onClose, 'Remove exercise')}
      onClose={onClose}
    />
  );
}

export const EditTemplateExerciseModal: Story = modalAStory('edit template exercise', (onClose) => (
  <EditTemplateExerciseExample onClose={onClose} />
));

export const SwapTemplateExerciseModal: Story = modalAStory('swap template exercise', (onClose) => (
  <SwapTemplateExerciseComponent
    visible
    currentExerciseId="storybook-exercise"
    onSwap={action('Swap exercise')}
    onClose={onClose}
  />
));

export const PlanReviewAddModal: Story = modalAStory('plan review add', (onClose) => (
  <PlanReviewAddComponent
    workoutIndex={null}
    defaultName="Day 1"
    onAdd={action('Add workout')}
    onClose={onClose}
  />
));
