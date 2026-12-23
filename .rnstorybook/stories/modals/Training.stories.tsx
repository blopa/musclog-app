import type { Meta, StoryObj } from '@storybook/react-native';
import { useState } from 'react';
import { action } from 'storybook/actions';

import { FilterWorkoutsModal } from '@/components/modals/FilterWorkoutsModal';
import { FitnessGoalsTabContent } from '@/components/modals/FitnessGoalsTabContent';
import { FreeSessionExerciseCompleteModal } from '@/components/modals/FreeSessionExerciseCompleteModal';
import { GenerateWorkoutWithAiModal } from '@/components/modals/GenerateWorkoutWithAiModal';
import GoalsManagementModal from '@/components/modals/GoalsManagementModal';
import { GoalWizardModal } from '@/components/modals/GoalWizardModal';
import { ImportWorkoutsModal } from '@/components/modals/ImportWorkoutsModal';
import { LogCardioModal } from '@/components/modals/LogCardioModal';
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

import { ModalRecord } from './ModalRecords';
import {
  DAY,
  EXERCISE_ID,
  finishModal,
  modalStory,
  PLAN_ID,
  TEMPLATE_ID,
  WORKOUT_LOG_ID,
} from './ModalStoryHost';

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

export const FilterWorkouts: Story = modalStory('filter workouts', (close) => (
  <FilterWorkoutsModal
    visible
    onClose={close}
    onApplyFilters={finishModal(close, 'Apply workout filters')}
    onClearFilters={action('Clear workout filters')}
  />
));
export const FitnessGoals: Story = {
  render: (_args) => <FitnessGoalsTabContent visible onNewGoal={action('New fitness goal')} />,
};
export const FreeSessionComplete: Story = modalStory('free-session exercise complete', (close) => (
  <FreeSessionExerciseCompleteModal
    visible
    onClose={close}
    exerciseName="Bench press"
    exerciseId={EXERCISE_ID}
    sets={sampleSets}
    units="metric"
    onAddNextExercise={finishModal(close, 'Add next exercise')}
    onFinishWorkout={finishModal(close, 'Finish workout')}
  />
));
export const GenerateWorkoutWithAi: Story = modalStory('generate workout with AI', (close) => (
  <GenerateWorkoutWithAiModal visible onClose={close} />
));
export const GoalsManagement: Story = modalStory('fitness goals management', (close) => (
  <GoalsManagementModal visible tab="fitness" onClose={close} />
));
export const GoalWizard: Story = modalStory('nutrition goal wizard', (close) => (
  <GoalWizardModal
    visible
    onClose={close}
    onComplete={finishModal(close, 'Complete goal wizard')}
  />
));
export const ImportWorkouts: Story = modalStory('import workouts Android or file', (close) => (
  <ImportWorkoutsModal
    visible
    onClose={close}
    onParsed={finishModal(close, 'Parse imported workouts')}
  />
));
export const LogCardio: Story = modalStory('log cardio', (close) => (
  <LogCardioModal
    visible
    initial={{ activity: 'walk', distanceM: 2000, durationS: 1800, endedAt: DAY }}
    onClose={close}
    onLogged={finishModal(close, 'Log cardio')}
  />
));
export const PastWorkoutMenu: Story = modalStory('past workout menu', (close) => (
  <PastWorkoutBottomMenu
    visible
    workoutName="Upper body strength"
    onClose={close}
    onEdit={finishModal(close, 'Edit past workout')}
    onShare={finishModal(close, 'Share past workout')}
    onDelete={finishModal(close, 'Delete past workout')}
    onPreview={finishModal(close, 'Preview past workout')}
  />
));
export const PastWorkoutDetail: Story = modalStory('past workout detail', (close) => (
  <PastWorkoutDetailModal
    visible
    workoutId={WORKOUT_LOG_ID}
    allowDelete
    onClose={close}
    onDeleted={finishModal(close, 'Delete past workout')}
    onSetsSaved={action('Save past workout sets')}
  />
));
export const PastWorkoutsFilter: Story = modalStory('workout history filters', (close) => (
  <PastWorkoutsHistoryFilterMenu
    visible
    onClose={close}
    onApplyFilters={finishModal(close, 'Apply history filters')}
    onClearFilters={action('Clear history filters')}
  />
));
export const PastWorkoutsHistory: Story = modalStory('past workouts history', (close) => (
  <PastWorkoutsHistoryModal visible title="Workout history" onClose={close} />
));
export const ReplaceExercise: Story = modalStory('replace exercise', (close) => (
  <ReplaceExerciseModal
    visible
    currentExerciseId={EXERCISE_ID}
    onClose={close}
    onReplace={finishModal(close, 'Replace exercise')}
  />
));
export const SessionFeedback: Story = modalStory('session feedback', (close) => (
  <SessionFeedbackModal
    visible
    onClose={close}
    onSubmit={finishModal(close, 'Submit session feedback')}
  />
));
export const SessionFeedbackError: Story = modalStory('session feedback error', (close) => (
  <SessionFeedbackModal
    visible
    error="Couldn't save feedback. Please retry."
    onClose={close}
    onSubmit={action('Submit session feedback')}
  />
));
export const ViewExercise: Story = modalStory('exercise details', (close) => (
  <ViewExerciseModal
    visible
    exerciseId={EXERCISE_ID}
    onClose={close}
    onExerciseUpdated={action('Update exercise')}
    onExerciseDeleted={finishModal(close, 'Delete exercise')}
  />
));
export const WorkoutImport: Story = modalStory('workout file import', (close) => (
  <WorkoutImportModal visible onClose={close} />
));
export const WorkoutMuscles: Story = modalStory('workout muscles', (close) => (
  <WorkoutMusclesModal
    visible
    title="Muscles trained"
    muscleGroups={['chest', 'triceps', 'shoulders']}
    onClose={close}
  />
));
export const WorkoutOptions: Story = modalStory('workout options', (close) => (
  <WorkoutOptionsModal
    visible
    onClose={close}
    onPreviewWorkout={finishModal(close, 'Preview workout')}
    onWorkoutSettings={finishModal(close, 'Open workout settings')}
    onEndWorkout={finishModal(close, 'End workout')}
    onAddExercise={finishModal(close, 'Add exercise')}
  />
));
function PlanPicker({ plan, close }: { plan: WorkoutPlan; close: () => void }) {
  const [selected, setSelected] = useState<string[]>([plan.id]);
  return (
    <WorkoutPlanPickerModal
      visible
      plans={[plan]}
      selectedPlanIds={selected}
      onChange={(next) => {
        action('Change selected plans')(next);
        setSelected(next);
      }}
      onClose={close}
      onSave={finishModal(close, 'Save workout plans')}
      onCreatePlan={action('Create workout plan')}
    />
  );
}

export const WorkoutPlanPicker: Story = modalStory('workout plan picker', (close) => (
  <ModalRecord<WorkoutPlan> table="workout_plans" id={PLAN_ID}>
    {(plan) => <PlanPicker plan={plan} close={close} />}
  </ModalRecord>
));
export const WorkoutSessionHistory: Story = modalStory('workout session history', (close) => (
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
));
export const WorkoutSessionOverview: Story = modalStory('workout session overview', (close) => (
  <WorkoutSessionOverviewModal
    visible
    workoutLogId={WORKOUT_LOG_ID}
    onClose={close}
    onResumeSession={finishModal(close, 'Resume workout session')}
    onSelectExercise={action('Select session exercise')}
    onCancelWorkout={finishModal(close, 'Cancel workout session')}
    onFinishWorkout={finishModal(close, 'Finish workout session')}
  />
));
export const WorkoutSettings: Story = modalStory('workout settings', (close) => (
  <WorkoutSettingsModal visible onClose={close} />
));
export const WorkoutShare: Story = modalStory('share workout', (close) => (
  <WorkoutShareSheet
    target={{ kind: 'workout', id: TEMPLATE_ID, name: 'Upper body strength' }}
    onClose={close}
  />
));
