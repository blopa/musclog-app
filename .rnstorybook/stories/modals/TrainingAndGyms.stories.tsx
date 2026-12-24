import type { Meta, StoryObj } from '@storybook/react-native';
import { useRef, useState } from 'react';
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
import { ExercisePickerCreate as ExercisePickerCreateComponent } from '@/components/modals/exercisePicker/ExercisePickerCreate';
import { ExercisePickerList as ExercisePickerListComponent } from '@/components/modals/exercisePicker/ExercisePickerList';
import { useExercisePicker } from '@/components/modals/exercisePicker/useExercisePicker';
import ExercisesComponent from '@/components/modals/ExercisesModal';
import { ExternalWorkoutPlanModal as ExternalWorkoutPlanComponent } from '@/components/modals/ExternalWorkoutPlanModal';
import { SwapTemplateExerciseModal as SwapTemplateExerciseComponent } from '@/components/modals/SwapTemplateExerciseModal';
import { PlanReviewAddModal as PlanReviewAddComponent } from '@/components/planReview/PlanReviewAddModal';
import type ExerciseGoal from '@/database/models/ExerciseGoal';
import type { GymSnapshot } from '@/utils/gym';
import type { TemplateSetDetail } from '@/utils/workout';

import { finishModal, modalStory } from './ModalStoryHost';

const meta = { title: 'Modals/Training and gyms' } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

export const AddExerciseModal: Story = modalStory('add exercise', (onClose) => (
  <AddExerciseComponent
    visible
    onClose={onClose}
    onAddExercise={finishModal(onClose, 'Add exercise to workout')}
  />
));

export const AddExerciseToSessionModal: Story = modalStory(
  'add exercise into session',
  (onClose) => (
    <AddExerciseToSessionComponent
      visible
      workoutLogId="storybook-workout-log"
      onClose={onClose}
      onAdded={finishModal(onClose, 'Exercise added to synthetic session')}
    />
  )
);

export const BleDevicePreviewModal: Story = modalStory('Bluetooth device preview', (onClose) => (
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

export const BleWorkoutDataModal: Story = modalStory('Bluetooth workout data', (onClose) => (
  <BleWorkoutDataComponent visible onClose={onClose} />
));

export const BrowseTemplatesModal: Story = modalStory('browse workout templates', (onClose) => (
  <BrowseTemplatesComponent
    visible
    onClose={onClose}
    onTemplateSelect={finishModal(onClose, 'Select template')}
  />
));

export const CreateEditPlanModal: Story = modalStory('create training plan', (onClose) => (
  <CreateEditPlanComponent
    visible
    onClose={onClose}
    onSaved={finishModal(onClose, 'Save workout plan')}
  />
));

export const CreateExerciseModal: Story = modalStory('create exercise', (onClose) => (
  <CreateExerciseComponent
    visible
    initialName="Cable shoulder raise"
    onClose={onClose}
    onCreated={finishModal(onClose, 'Create sample exercise')}
  />
));

export const CreateWorkoutModal: Story = modalStory('create workout', (onClose) => (
  <CreateWorkoutComponent visible initialTitle="Push Day" onClose={onClose} />
));

export const CreateWorkoutOptionsModal: Story = modalStory('create workout options', (onClose) => (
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

export const EditGymModal: Story = modalStory('edit gym', (onClose) => (
  <EditGymComponent visible gym={gym} onClose={onClose} />
));

export const CreateFirstGym: Story = modalStory('first gym', (onClose) => (
  <EditGymComponent visible gym={null} isFirstGym onClose={onClose} />
));

export const EditPastWorkoutDataModal: Story = modalStory('edit historical sets', (onClose) => (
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
    onSave={finishModal(onClose, 'Save edited sets')}
  />
));

export const EditWorkoutMetadataModal: Story = modalStory('edit workout time', (onClose) => (
  <EditWorkoutMetadataComponent
    visible
    initialStartedAt={Date.now() - 3_600_000}
    initialCompletedAt={Date.now()}
    onClose={onClose}
    onSave={finishModal(onClose, 'Save workout metadata')}
  />
));

export const EndWorkoutModal: Story = modalStory('finish workout', (onClose) => (
  <EndWorkoutComponent
    visible
    onClose={onClose}
    onFinishAndSave={finishModal(onClose, 'Finish and save')}
    onFinishAndDiscard={finishModal(onClose, 'Finish and discard')}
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

export const ExerciseGoalCreationModal: Story = modalStory('create exercise goal', (onClose) => (
  <ExerciseGoalCreationComponent
    visible
    onClose={onClose}
    onSave={finishModal(onClose, 'Save exercise goal')}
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

export const ExerciseGoalDetailModal: Story = modalStory('exercise goal progress', (onClose) => (
  <ExerciseGoalDetailComponent
    visible
    goal={exerciseGoal}
    onClose={onClose}
    onDelete={finishModal(onClose, 'Delete sample goal')}
  />
));

function ExerciseBrowseExample() {
  const picker = useExercisePicker({ visible: true });
  const [selectedId, setSelectedId] = useState<string>();
  const scrollRef = useRef(null);
  return (
    <View className="flex-1">
      <ExercisePickerListComponent
        scroller={{ ref: scrollRef, className: 'flex-1', contentContainerStyle: {} }}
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

export const ExercisePickerList: Story = { render: (_args) => <ExerciseBrowseExample /> };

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
      onCreated={finishModal(onClose, 'Create exercise from picker')}
    />
  );
}

export const ExercisePickerCreate: Story = modalStory('create exercise from picker', (onClose) => (
  <ExerciseCreateExample onClose={onClose} />
));

export const ExercisesModal: Story = modalStory('exercise library', (onClose) => (
  <ExercisesComponent
    visible
    onClose={onClose}
    onSelectExercise={finishModal(onClose, 'Select exercise')}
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

export const ExternalWorkoutPlanModal: Story = modalStory(
  'external workout plan review',
  (onClose) => (
    <ExternalWorkoutPlanComponent
      visible
      incoming={workoutPlan}
      onClose={onClose}
      onCreated={finishModal(onClose, 'Create sample workout plan')}
    />
  )
);

export const ExternalWorkoutPlanInstructions: Story = modalStory(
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
      onRemove={finishModal(onClose, 'Remove exercise')}
      onClose={onClose}
    />
  );
}

export const EditTemplateExerciseModal: Story = modalStory('edit template exercise', (onClose) => (
  <EditTemplateExerciseExample onClose={onClose} />
));

export const SwapTemplateExerciseModal: Story = modalStory('swap template exercise', (onClose) => (
  <SwapTemplateExerciseComponent
    visible
    currentExerciseId="storybook-exercise"
    onSwap={action('Swap exercise')}
    onClose={onClose}
  />
));

export const PlanReviewAddModal: Story = modalStory('plan review add', (onClose) => (
  <PlanReviewAddComponent
    workoutIndex={null}
    defaultName="Day 1"
    onAdd={action('Add workout')}
    onClose={onClose}
  />
));
