import type { Meta, StoryObj } from '@storybook/react-native';
import { useState } from 'react';
import { action } from 'storybook/actions';

import { WebsiteStoryScope } from '@/.rnstorybook/fixtures/website/WebsiteStoryScope';
import { ExerciseCard } from '@/components/website/workoutBuilder/ExerciseCard';
import { ItemControls } from '@/components/website/workoutBuilder/ItemControls';
import { LibraryPanel } from '@/components/website/workoutBuilder/LibraryPanel';
import { NumberInput } from '@/components/website/workoutBuilder/NumberInput';
import { WorkoutPanel } from '@/components/website/workoutBuilder/WorkoutPanel';
import WorkoutBuilderEditor from '@/components/website/WorkoutBuilderEditor.web';
import WorkoutBuilderHandoff from '@/components/website/WorkoutBuilderHandoff.web';
import { getWorkoutBuilderCatalogue } from '@/utils/workoutBuilder/catalogue';
import {
  createWorkoutBuilderDraft,
  type WorkoutBuilderDraft,
  type WorkoutBuilderExercise,
} from '@/utils/workoutBuilder/contract';

const meta = {
  title: 'Website/Workout builder',
  decorators: [
    (Story) => (
      <WebsiteStoryScope>
        <Story />
      </WebsiteStoryScope>
    ),
  ],
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

const catalogue = getWorkoutBuilderCatalogue();

const exampleExercise: WorkoutBuilderExercise = {
  id: 'storybook-exercise-one',
  name: 'Bench Press',
  equipment: 'barbell',
  muscle: 'chest',
  notes: 'Pause briefly at the bottom.',
  sets: [
    { reps: 8, weightKg: 50, restSeconds: 90 },
    { reps: 7, weightKg: 52.5, restSeconds: 90 },
    { reps: 6, weightKg: 55, restSeconds: 120 },
  ],
};
const secondExercise: WorkoutBuilderExercise = {
  id: 'storybook-exercise-two',
  name: 'Bodyweight Push-Up with a long exercise name',
  notes: '',
  sets: [{ reps: 12, restSeconds: 60 }],
};

const populatedDraft: WorkoutBuilderDraft = {
  name: 'Upper body strength',
  mode: 'weekly',
  workouts: [
    {
      id: 'storybook-workout-one',
      name: 'Upper body',
      days: [0, 3],
      exercises: [exampleExercise, secondExercise],
    },
    {
      id: 'storybook-workout-two',
      name: 'Lower body',
      days: [1, 4],
      exercises: [
        {
          id: 'storybook-exercise-three',
          name: 'Squat',
          notes: '',
          sets: [{ reps: 8, weightKg: 60 }],
        },
      ],
    },
  ],
};

function ExerciseExample({ imperial = false }: { imperial?: boolean }) {
  const [exercise, setExercise] = useState(exampleExercise);
  return (
    <ExerciseCard
      exercise={exercise}
      index={0}
      units={imperial ? 'imperial' : 'metric'}
      first
      last={false}
      onChange={(next) => {
        setExercise(next);
        action('Exercise changed')(next);
      }}
      onMove={action('Move exercise')}
      onDuplicate={action('Duplicate exercise')}
      onRemove={action('Remove exercise')}
    />
  );
}

export const ExerciseCardMetric: Story = {
  name: 'Exercise card / metric sets',
  render: (_args) => <ExerciseExample />,
};
export const ExerciseCardImperial: Story = {
  name: 'Exercise card / imperial',
  render: (_args) => <ExerciseExample imperial />,
};

export const ItemControlsMiddle: Story = {
  name: 'Item controls / middle item',
  render: (_args) => (
    <ItemControls
      name="Bench Press"
      first={false}
      last={false}
      onMove={action('Move')}
      onDuplicate={action('Duplicate')}
      onRemove={action('Remove')}
    />
  ),
};
export const ItemControlsFirst: Story = {
  name: 'Item controls / first item',
  render: (_args) => (
    <ItemControls
      name="Bench Press"
      first
      last={false}
      onMove={action('Move')}
      onRemove={action('Remove')}
    />
  ),
};
export const ItemControlsLast: Story = {
  name: 'Item controls / last item',
  render: (_args) => (
    <ItemControls
      name="Bench Press"
      first={false}
      last
      onMove={action('Move')}
      onRemove={action('Remove')}
    />
  ),
};

export const LibraryPanelAvailable: Story = {
  name: 'Exercise library / selectable',
  render: (_args) => (
    <LibraryPanel
      exercises={catalogue}
      canAdd
      workoutHref="#workout"
      onAdd={action('Add exercise')}
    />
  ),
};
export const LibraryPanelFull: Story = {
  name: 'Exercise library / workout limit reached',
  render: (_args) => (
    <LibraryPanel
      exercises={catalogue}
      canAdd={false}
      workoutHref="#workout"
      onAdd={action('Add exercise')}
    />
  ),
};
export const LibraryPanelEmpty: Story = {
  name: 'Exercise library / no matches',
  render: (_args) => (
    <LibraryPanel
      exercises={[]}
      canAdd
      workoutHref="#workout"
      onAdd={action('Add custom exercise')}
    />
  ),
};

function NumberExample({
  optional = false,
  decimal = false,
}: {
  optional?: boolean;
  decimal?: boolean;
}) {
  const [value, setValue] = useState<number | undefined>(optional ? undefined : decimal ? 52.5 : 8);
  return (
    <label className="flex flex-col gap-2 text-sm text-text-primary">
      {decimal ? 'Weight' : 'Reps'}
      <NumberInput
        label={decimal ? 'Weight' : 'Reps'}
        value={value}
        onChange={(next) => {
          setValue(next);
          action('Number changed')(next);
        }}
        minimum={decimal ? 0 : 1}
        maximum={decimal ? 300 : 100}
        optional={optional}
        decimal={decimal}
      />
    </label>
  );
}

export const NumberInputReps: Story = {
  name: 'Number input / reps',
  render: (_args) => <NumberExample />,
};
export const NumberInputOptionalWeight: Story = {
  name: 'Number input / optional weight',
  render: (_args) => <NumberExample optional decimal />,
};
export const NumberInputDecimal: Story = {
  name: 'Number input / decimal',
  render: (_args) => <NumberExample decimal />,
};

function WorkoutPanelExample({ empty = false }: { empty?: boolean }) {
  const [draft, setDraft] = useState<WorkoutBuilderDraft>(
    empty ? createWorkoutBuilderDraft() : populatedDraft
  );
  const [activeId, setActiveId] = useState(draft.workouts[0].id);
  const active = draft.workouts.find((workout) => workout.id === activeId) ?? draft.workouts[0];

  return (
    <WorkoutPanel
      draft={draft}
      active={active}
      units="metric"
      workoutName={(position) => 'Workout ' + position}
      libraryHref="#exercise-library"
      onDraftChange={(next) => {
        setDraft(next);
        action('Draft changed')(next);
      }}
      onSelect={setActiveId}
      onAdded={action('Workout added')}
    />
  );
}

export const WorkoutPanelPopulated: Story = {
  name: 'Workout panel / weekly plan',
  render: (_args) => <WorkoutPanelExample />,
};
export const WorkoutPanelEmpty: Story = {
  name: 'Workout panel / empty',
  render: (_args) => <WorkoutPanelExample empty />,
};

function EditorExample({ empty = false }: { empty?: boolean }) {
  const [draft, setDraft] = useState<WorkoutBuilderDraft>(
    empty ? createWorkoutBuilderDraft() : populatedDraft
  );
  return (
    <WorkoutBuilderEditor
      draft={draft}
      onDraftChange={(next) => {
        setDraft(next);
        action('Draft changed')(next);
      }}
      exercises={catalogue}
    />
  );
}

export const WorkoutBuilderEditorPopulated: Story = {
  name: 'Editor / weekly plan',
  render: (_args) => <EditorExample />,
};
export const WorkoutBuilderEditorEmpty: Story = {
  name: 'Editor / start from scratch',
  render: (_args) => <EditorExample empty />,
};

export const WorkoutBuilderHandoffReady: Story = {
  name: 'Handoff / complete draft',
  render: (_args) => <WorkoutBuilderHandoff draft={populatedDraft} />,
};
export const WorkoutBuilderHandoffIncomplete: Story = {
  name: 'Handoff / incomplete draft',
  render: (_args) => <WorkoutBuilderHandoff draft={createWorkoutBuilderDraft()} />,
};
