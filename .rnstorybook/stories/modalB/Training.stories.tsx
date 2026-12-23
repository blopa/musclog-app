import type { Meta, StoryObj } from '@storybook/react-native';
import { useState } from 'react';
import { fn } from 'storybook/test';

import { FilterWorkoutsModal } from '@/components/modals/FilterWorkoutsModal';
import { FitnessGoalsTabContent } from '@/components/modals/FitnessGoalsTabContent';
import { FreeSessionExerciseCompleteModal } from '@/components/modals/FreeSessionExerciseCompleteModal';
import { GenerateWorkoutWithAiModal } from '@/components/modals/GenerateWorkoutWithAiModal';
import GoalsManagementModal from '@/components/modals/GoalsManagementModal';
import { GoalWizardModal } from '@/components/modals/GoalWizardModal';
import { ImportWorkoutsModal } from '@/components/modals/ImportWorkoutsModal';
import { LogCardioModal } from '@/components/modals/LogCardioModal';
import { LogSetPerformanceModal } from '@/components/modals/LogSetPerformanceModal';
import { PastWorkoutBottomMenu } from '@/components/modals/PastWorkoutBottomMenu';
import PastWorkoutDetailModal from '@/components/modals/PastWorkoutDetailModal';
import { PastWorkoutsHistoryFilterMenu } from '@/components/modals/PastWorkoutsHistoryFilterMenu';
import PastWorkoutsHistoryModal from '@/components/modals/PastWorkoutsHistoryModal';
import { ReplaceExerciseModal } from '@/components/modals/ReplaceExerciseModal';
import { SessionFeedbackModal } from '@/components/modals/SessionFeedbackModal';
import ViewExerciseModal from '@/components/modals/ViewExerciseModal';
import { WorkoutImportModal } from '@/components/modals/WorkoutImportModal';
import { WorkoutMusclesModal } from '@/components/modals/WorkoutMusclesModal';
import { WorkoutOptionsModal } from '@/components/modals/WorkoutOptionsModal';
import { WorkoutPlanPickerModal } from '@/components/modals/WorkoutPlanPickerModal';
import { WorkoutSessionHistoryModal } from '@/components/modals/WorkoutSessionHistoryModal';
import WorkoutSessionOverviewModal from '@/components/modals/WorkoutSessionOverviewModal';
import { WorkoutSettingsModal } from '@/components/modals/WorkoutSettingsModal';
import { WorkoutShareSheet } from '@/components/modals/WorkoutShareSheet';
import type Exercise from '@/database/models/Exercise';
import type WorkoutLog from '@/database/models/WorkoutLog';
import type WorkoutPlan from '@/database/models/WorkoutPlan';
import type { EnrichedWorkoutLogSet } from '@/database/services/WorkoutService';

import {
  DAY,
  EXERCISE_ID,
  ModalPreview,
  PLAN_ID,
  TEMPLATE_ID,
  WORKOUT_LOG_ID,
} from './ModalPreview';
import { ModalRecord } from './ModalRecords';

const meta = { title: 'Modals/Training' } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

const sampleSets: EnrichedWorkoutLogSet[] = [
  {
    id: 'storybook-set-1',
    logExerciseId: 'storybook-log-exercise',
    exerciseId: EXERCISE_ID,
    reps: 10,
    weight: 80,
    difficultyLevel: 8,
    completionStatus: 'performed',
    restTimeAfter: 90,
    repsInReserve: 2,
    setType: 'normal',
    setOrder: 0,
    createdAt: DAY.getTime(),
    updatedAt: DAY.getTime(),
    isSkipped: false,
  },
  {
    id: 'storybook-set-2',
    logExerciseId: 'storybook-log-exercise',
    exerciseId: EXERCISE_ID,
    reps: 8,
    weight: 85,
    difficultyLevel: 9,
    completionStatus: 'performed',
    restTimeAfter: 90,
    repsInReserve: 1,
    setType: 'normal',
    setOrder: 1,
    createdAt: DAY.getTime(),
    updatedAt: DAY.getTime(),
    isSkipped: false,
  },
];

export const FilterWorkouts: Story = {
  render: (_args) => (
    <ModalPreview label="filter workouts">
      {(close) => (
        <FilterWorkoutsModal
          visible
          onClose={close}
          onApplyFilters={fn(close)}
          onClearFilters={fn()}
        />
      )}
    </ModalPreview>
  ),
};
export const FitnessGoals: Story = {
  render: (_args) => <FitnessGoalsTabContent visible onNewGoal={fn()} />,
};
export const FreeSessionComplete: Story = {
  render: (_args) => (
    <ModalPreview label="free-session exercise complete">
      {(close) => (
        <FreeSessionExerciseCompleteModal
          visible
          onClose={close}
          exerciseName="Bench press"
          exerciseId={EXERCISE_ID}
          sets={sampleSets}
          units="metric"
          onAddNextExercise={fn(close)}
          onFinishWorkout={fn(close)}
        />
      )}
    </ModalPreview>
  ),
};
export const GenerateWorkoutWithAi: Story = {
  render: (_args) => (
    <ModalPreview label="generate workout with AI">
      {(close) => <GenerateWorkoutWithAiModal visible onClose={close} />}
    </ModalPreview>
  ),
};
export const GoalsManagement: Story = {
  render: (_args) => (
    <ModalPreview label="fitness goals management">
      {(close) => <GoalsManagementModal visible tab="fitness" onClose={close} />}
    </ModalPreview>
  ),
};
export const GoalWizard: Story = {
  render: (_args) => (
    <ModalPreview label="nutrition goal wizard">
      {(close) => <GoalWizardModal visible onClose={close} onComplete={fn(close)} />}
    </ModalPreview>
  ),
};
export const ImportWorkouts: Story = {
  render: (_args) => (
    <ModalPreview label="import workouts Android or file">
      {(close) => <ImportWorkoutsModal visible onClose={close} onWorkoutsImported={fn(close)} />}
    </ModalPreview>
  ),
};
export const LogCardio: Story = {
  render: (_args) => (
    <ModalPreview label="log cardio">
      {(close) => (
        <LogCardioModal
          visible
          initial={{ activity: 'walk', distanceM: 2000, durationS: 1800, endedAt: DAY }}
          onClose={close}
          onLogged={fn(close)}
        />
      )}
    </ModalPreview>
  ),
};
export const LogSetPerformance: Story = {
  render: (_args) => (
    <ModalPreview label="log set performance">
      {(close) => (
        <LogSetPerformanceModal
          visible
          exerciseName="Bench press"
          setLabel="Set 2"
          weight={80}
          reps={8}
          partials={0}
          repsInReserve={2}
          initialRpe={8}
          units="metric"
          onClose={close}
          onConfirm={fn(close)}
          onEditSetDetails={fn()}
        />
      )}
    </ModalPreview>
  ),
};
export const PastWorkoutMenu: Story = {
  render: (_args) => (
    <ModalPreview label="past workout menu">
      {(close) => (
        <PastWorkoutBottomMenu
          visible
          workoutName="Upper body strength"
          onClose={close}
          onEdit={fn(close)}
          onShare={fn(close)}
          onDelete={fn(close)}
          onPreview={fn(close)}
        />
      )}
    </ModalPreview>
  ),
};
export const PastWorkoutDetail: Story = {
  render: (_args) => (
    <ModalPreview label="past workout detail">
      {(close) => (
        <PastWorkoutDetailModal
          visible
          workoutId={WORKOUT_LOG_ID}
          allowDelete
          onClose={close}
          onDeleted={fn(close)}
          onSetsSaved={fn()}
        />
      )}
    </ModalPreview>
  ),
};
export const PastWorkoutsFilter: Story = {
  render: (_args) => (
    <ModalPreview label="workout history filters">
      {(close) => (
        <PastWorkoutsHistoryFilterMenu
          visible
          onClose={close}
          onApplyFilters={fn(close)}
          onClearFilters={fn()}
        />
      )}
    </ModalPreview>
  ),
};
export const PastWorkoutsHistory: Story = {
  render: (_args) => (
    <ModalPreview label="past workouts history">
      {(close) => <PastWorkoutsHistoryModal visible title="Workout history" onClose={close} />}
    </ModalPreview>
  ),
};
export const ReplaceExercise: Story = {
  render: (_args) => (
    <ModalPreview label="replace exercise">
      {(close) => (
        <ReplaceExerciseModal
          visible
          currentExerciseId={EXERCISE_ID}
          onClose={close}
          onReplace={fn(close)}
        />
      )}
    </ModalPreview>
  ),
};
export const SessionFeedback: Story = {
  render: (_args) => (
    <ModalPreview label="session feedback">
      {(close) => <SessionFeedbackModal visible onClose={close} onSubmit={fn(close)} />}
    </ModalPreview>
  ),
};
export const SessionFeedbackError: Story = {
  render: (_args) => (
    <ModalPreview label="session feedback error">
      {(close) => (
        <SessionFeedbackModal
          visible
          error="Couldn't save feedback. Please retry."
          onClose={close}
          onSubmit={fn()}
        />
      )}
    </ModalPreview>
  ),
};
export const ViewExercise: Story = {
  render: (_args) => (
    <ModalPreview label="exercise details">
      {(close) => (
        <ViewExerciseModal
          visible
          exerciseId={EXERCISE_ID}
          onClose={close}
          onExerciseUpdated={fn()}
          onExerciseDeleted={fn(close)}
        />
      )}
    </ModalPreview>
  ),
};
export const WorkoutImport: Story = {
  render: (_args) => (
    <ModalPreview label="workout file import">
      {(close) => <WorkoutImportModal visible onClose={close} />}
    </ModalPreview>
  ),
};
export const WorkoutMuscles: Story = {
  render: (_args) => (
    <ModalPreview label="workout muscles">
      {(close) => (
        <WorkoutMusclesModal
          visible
          title="Muscles trained"
          muscleGroups={['chest', 'triceps', 'shoulders']}
          onClose={close}
        />
      )}
    </ModalPreview>
  ),
};
export const WorkoutOptions: Story = {
  render: (_args) => (
    <ModalPreview label="workout options">
      {(close) => (
        <WorkoutOptionsModal
          visible
          onClose={close}
          onPreviewWorkout={fn(close)}
          onWorkoutSettings={fn(close)}
          onEndWorkout={fn(close)}
          onAddExercise={fn(close)}
        />
      )}
    </ModalPreview>
  ),
};
function PlanPicker({ plan, close }: { plan: WorkoutPlan; close: () => void }) {
  const [selected, setSelected] = useState<string[]>([plan.id]);
  return (
    <WorkoutPlanPickerModal
      visible
      plans={[plan]}
      selectedPlanIds={selected}
      onChange={fn(setSelected)}
      onClose={close}
      onSave={fn(close)}
      onCreatePlan={fn()}
    />
  );
}

export const WorkoutPlanPicker: Story = {
  render: (_args) => (
    <ModalPreview label="workout plan picker">
      {(close) => (
        <ModalRecord<WorkoutPlan> table="workout_plans" id={PLAN_ID}>
          {(plan) => <PlanPicker plan={plan} close={close} />}
        </ModalRecord>
      )}
    </ModalPreview>
  ),
};
export const WorkoutSessionHistory: Story = {
  render: (_args) => (
    <ModalPreview label="workout session history">
      {(close) => (
        <ModalRecord<WorkoutLog> table="workout_logs" id={WORKOUT_LOG_ID}>
          {(log) => (
            <ModalRecord<Exercise> table="exercises" id={EXERCISE_ID}>
              {(exercise) => (
                <WorkoutSessionHistoryModal
                  visible
                  onClose={close}
                  workoutLog={log}
                  exercises={[exercise]}
                  sets={sampleSets}
                  shouldShowTimer={false}
                />
              )}
            </ModalRecord>
          )}
        </ModalRecord>
      )}
    </ModalPreview>
  ),
};
export const WorkoutSessionOverview: Story = {
  render: (_args) => (
    <ModalPreview label="workout session overview">
      {(close) => (
        <WorkoutSessionOverviewModal
          visible
          workoutLogId={WORKOUT_LOG_ID}
          onClose={close}
          onResumeSession={fn(close)}
          onSelectExercise={fn()}
          onCancelWorkout={fn(close)}
          onFinishWorkout={fn(close)}
        />
      )}
    </ModalPreview>
  ),
};
export const WorkoutSettings: Story = {
  render: (_args) => (
    <ModalPreview label="workout settings">
      {(close) => <WorkoutSettingsModal visible onClose={close} />}
    </ModalPreview>
  ),
};
export const WorkoutShare: Story = {
  render: (_args) => (
    <ModalPreview label="share workout">
      {(close) => (
        <WorkoutShareSheet
          target={{ kind: 'workout', id: TEMPLATE_ID, name: 'Upper body strength' }}
          onClose={close}
        />
      )}
    </ModalPreview>
  ),
};
