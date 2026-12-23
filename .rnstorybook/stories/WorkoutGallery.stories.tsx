import type { Meta, StoryObj } from '@storybook/react-native';
import { Dumbbell } from 'lucide-react-native';
import { type ReactNode, useState } from 'react';
import { Platform, Text, View } from 'react-native';
import { action } from 'storybook/actions';

import { Button } from '@/components/theme/Button';
import { BlankWorkoutStats as Blank } from '@/components/workout/BlankWorkoutStats';
import { BodyweightRepCeilingPicker as RepPicker } from '@/components/workout/BodyweightRepCeilingPicker';
import { CardioSummaryCard as Cardio } from '@/components/workout/CardioSummaryCard';
import { CreateExerciseButton as CreateExercise } from '@/components/workout/CreateExerciseButton';
import { ExerciseAliasesSection as Aliases } from '@/components/workout/ExerciseAliasesSection';
import { ExerciseNotesSheet as NotesSheet } from '@/components/workout/ExerciseNotesSheet';
import { ExerciseRestrictionSection as Restrictions } from '@/components/workout/ExerciseRestrictionSection';
import { ExerciseUserSettingsSection as Settings } from '@/components/workout/ExerciseUserSettingsSection';
import { PlateCalculatorSheet as Plates } from '@/components/workout/PlateCalculatorSheet';
import {
  PlatedExerciseBandCard as ExerciseBand,
  PlatedSuccessSticker as SuccessSticker,
} from '@/components/workout/PlatedFreeSessionExercise';
import {
  PlatedHistoryCard as HistoryCard,
  PlatedHistoryCardSkeleton as HistorySkeleton,
} from '@/components/workout/PlatedHistoryCard';
import { PlatedSessionHero as Hero } from '@/components/workout/PlatedSessionHero';
import {
  PlatedExerciseCard as ExerciseCard,
  PlatedWorkoutInfo as WorkoutInfo,
} from '@/components/workout/PlatedSessionOverview';
import { PlatedWorkoutSummary as Summary } from '@/components/workout/PlatedWorkoutSummary';
import {
  ProgressionRuleFields as RuleFields,
  ProgressionRuleRow as RuleRow,
  ProgressionRuleSheet as RuleSheet,
} from '@/components/workout/ProgressionRuleEditor';
import { RestAlertsPrompt as AlertsPrompt } from '@/components/workout/RestAlertsPrompt';
import { useWorkoutTodayActions } from '@/components/workout/useWorkoutTodayActions';
import { VolumeTrendCard as VolumeTrend } from '@/components/workout/VolumeTrendCard';
import { WeightUnitOverridePicker as UnitPicker } from '@/components/workout/WeightUnitOverridePicker';
import { WorkoutLibraryContent as LibraryContent } from '@/components/workout/WorkoutLibraryContent';
import { WorkoutLibrarySkeleton as LibrarySkeleton } from '@/components/workout/WorkoutLibrarySkeleton';
import { WorkoutPlanSection as PlanSection } from '@/components/workout/WorkoutPlanSection';
import { WorkoutRecommendationList as Recommendations } from '@/components/workout/WorkoutRecommendationList';
import { WorkoutReminderExplainerSheet as Reminder } from '@/components/workout/WorkoutReminderExplainerSheet';
import { WorkoutSessionFeedback as Feedback } from '@/components/workout/WorkoutSessionFeedback';
import { WorkoutSessionInsights as Insights } from '@/components/workout/WorkoutSessionInsights';
import { WorkoutSummaryProgression as Progression } from '@/components/workout/WorkoutSummaryProgression';
import { WorkoutTodayCard as Today } from '@/components/workout/WorkoutTodayCard';
import { WorkoutTodayModals as TodayModals } from '@/components/workout/WorkoutTodayModals';
import type Exercise from '@/database/models/Exercise';
import type { TemplateRecommendation } from '@/database/services/WorkoutProgressionService';
import { useTheme } from '@/hooks/useTheme';
import type { WorkoutTemplateWithMetadata } from '@/hooks/useWorkoutTemplates';
import { defaultProgressionRule, type ProgressionRule } from '@/utils/progressionRuleSchema';
import { isPlated } from '@/utils/skin';
import type { WeightUnitOverride } from '@/utils/unitConversion';
import { getWeightUnitI18nKey } from '@/utils/units';
import type { WorkoutHistoryItem } from '@/utils/workoutHistory';
import type { PlanMembershipSummary, WorkoutPlanSummary } from '@/utils/workoutPlanGrouping';

const meta = { title: 'Workout/Components' } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;
const activity = action('workout action');
const asyncActivity = async (...args: unknown[]) => {
  activity(...args);
};

const rule = defaultProgressionRule('double_progression');
const templates: WorkoutTemplateWithMetadata[] = [
  {
    id: 'preview-push',
    name: 'Push day',
    type: 'strength',
    exerciseCount: 6,
    duration: '45 min',
    description: 'Chest and shoulders',
  },
  {
    id: 'preview-pull',
    name: 'Pull day',
    type: 'strength',
    exerciseCount: 5,
    description: 'Back and biceps',
  },
  {
    id: 'preview-legs',
    name: 'Leg day',
    type: 'strength',
    exerciseCount: 5,
    description: 'Squat and hamstrings',
  },
];
const plans: WorkoutPlanSummary[] = [
  { id: 'preview-plan', name: 'Three-day split', cycleType: 'weekly' },
];
const memberships: PlanMembershipSummary[] = templates.map((template, position) => ({
  templateId: template.id,
  planId: plans[0].id,
  position,
  weekDays: [position * 2],
}));
const history: WorkoutHistoryItem = {
  id: 'storybook-workout-log',
  name: 'Push day',
  date: 'Monday, 21 December',
  dateTimestamp: Date.now(),
  icon: Dumbbell,
  iconBgColor: '#98bc43',
  iconBgOpacity: '#98bc4320',
  prCount: 2,
  stats: [
    { label: 'Time', value: '47 min' },
    { label: 'Volume', value: '3,150 kg' },
    { label: 'Sets', value: '16' },
  ],
};
const exercise = {
  id: 'storybook-exercise',
  name: 'Barbell Bench Press',
  equipmentType: 'barbell',
  muscleGroup: 'chest',
  imageUrl: '',
} as Exercise;
const recommendations: TemplateRecommendation[] = [
  {
    exercise,
    templateExerciseId: 'preview-template-exercise',
    sets: [
      { id: 's1', weight: 60, reps: 9 },
      { id: 's2', weight: 60, reps: 9 },
      { id: 's3', weight: 60, reps: 8 },
    ],
    changes: [],
    state: null,
    previous: null,
    status: 'rule',
    rule,
  },
];

function PlatedOnly({ children }: { children: ReactNode }) {
  const { skin } = useTheme();
  return isPlated(skin) ? (
    children
  ) : (
    <Text className="text-text-secondary">
      Enable Plated in the Storybook theme controls to inspect this Plated-only component.
    </Text>
  );
}

function Sheet({
  label,
  render,
}: {
  label: string;
  render: (visible: boolean, onClose: () => void) => ReactNode;
}) {
  const [visible, setVisible] = useState(true);
  return (
    <>
      <Button label={label} onPress={() => setVisible(true)} />
      {render(visible, () => setVisible(false))}
    </>
  );
}

export const BlankWorkoutStats: Story = {
  render: (_args) => <Blank startTime={Date.now() - 620000} />,
};
export const BodyweightRepCeilingPicker: Story = {
  render: function Render(_args) {
    const [value, setValue] = useState(12);
    return <RepPicker value={value} onChange={setValue} />;
  },
};
export const CardioSummaryCard: Story = {
  render: (_args) => <Cardio activity="run" distance="5.2 km" pace="5:45 /km" />,
};
export const CreateExerciseButton: Story = {
  render: (_args) => (
    <CreateExercise query="Cable reverse fly" exercises={[exercise]} onPress={activity} />
  ),
};
export const ExerciseAliasesSection: Story = {
  render: (_args) => <Aliases exerciseId={exercise.id} />,
};
export const ExerciseNotesSheet: Story = {
  render: (_args) => (
    <Sheet
      label="Exercise notes"
      render={(visible, onClose) => (
        <NotesSheet
          visible={visible}
          onClose={onClose}
          exerciseName={exercise.name!}
          initialSessionNote="Keep elbows tucked."
          initialExerciseNote="Pause at bottom."
          canSaveToTemplate
          onSave={asyncActivity}
        />
      )}
    />
  ),
};
export const ExerciseRestrictionSection: Story = {
  render: (_args) => <Restrictions exerciseId={exercise.id} />,
};
export const ExerciseUserSettingsSection: Story = {
  render: (_args) => <Settings exerciseId={exercise.id} isBodyweight />,
};
export const PlateCalculatorSheet: Story = {
  render: (_args) => (
    <Sheet
      label="Plate calculator"
      render={(visible, onClose) => (
        <Plates visible={visible} onClose={onClose} targetKg={82.5} gym={null} units="metric" />
      )}
    />
  ),
};
export const PlateCalculatorSheetUnevenLoad: Story = {
  render: (_args) => (
    <Sheet
      label="Plate calculator"
      render={(visible, onClose) => (
        <Plates visible={visible} onClose={onClose} targetKg={83} gym={null} units="metric" />
      )}
    />
  ),
};
export const PlatedSuccessSticker: Story = {
  render: (_args) => (
    <PlatedOnly>
      <SuccessSticker />
    </PlatedOnly>
  ),
};
export const PlatedExerciseBandCard: Story = {
  render: (_args) => (
    <PlatedOnly>
      <ExerciseBand
        exerciseName={exercise.name!}
        photo={null}
        icon={Dumbbell}
        displayVolume="1,400"
        weightUnitKey={getWeightUnitI18nKey('metric')}
        setsCompleted={3}
      />
    </PlatedOnly>
  ),
};
export const PlatedHistoryCard: Story = {
  render: (_args) => (
    <PlatedOnly>
      <HistoryCard workout={history} index={0} onPress={activity} />
    </PlatedOnly>
  ),
};
export const PlatedHistoryCardSkeleton: Story = {
  render: (_args) => (
    <PlatedOnly>
      <HistorySkeleton index={1} />
    </PlatedOnly>
  ),
};
export const PlatedSessionHero: Story = {
  render: (_args) => (
    <PlatedOnly>
      <Hero
        eyebrow="Current workout"
        title="Push day"
        description="Chest, shoulders, triceps"
        timer={{ value: '24:18', label: 'Duration' }}
        volume="1,680 kg"
        setsDone="8/16"
      />
    </PlatedOnly>
  ),
};
export const PlatedWorkoutInfo: Story = {
  render: (_args) => (
    <PlatedOnly>
      <WorkoutInfo title="Push day" typeLabel="Strength" exerciseCount={6} />
    </PlatedOnly>
  ),
};
export const PlatedExerciseCard: Story = {
  render: (_args) => (
    <PlatedOnly>
      <View className="gap-3">
        {['Bench press', 'Overhead press', 'Cable fly'].map((name, index) => (
          <ExerciseCard
            key={name}
            name={name}
            index={index}
            imageUrl=""
            isCompleted={index === 0}
            isSkipped={index === 2}
            setsCompleted={index === 0 ? 3 : 0}
            totalSets={3}
            titleClassName="text-text-primary"
            onPress={activity}
          />
        ))}
      </View>
    </PlatedOnly>
  ),
};
export const PlatedWorkoutSummary: Story = {
  render: (_args) => (
    <PlatedOnly>
      <Summary
        duration={{ value: '47', suffix: 'min' }}
        volume="3,150"
        volumeUnit="kg"
        energy="325"
        energyUnit="kcal"
        records="2"
        onEditTime={activity}
        onEdit={activity}
      />
    </PlatedOnly>
  ),
};
export const ProgressionRuleFields: Story = {
  render: function Render(_args) {
    const [value, setValue] = useState<ProgressionRule | null>(rule);
    return <RuleFields value={value} onChange={setValue} units="metric" plannedWeightKg={60} />;
  },
};
export const ProgressionRuleRow: Story = {
  render: (_args) => <RuleRow value={rule} onPress={activity} />,
};
export const ProgressionRuleSheet: Story = {
  render: function Render(_args) {
    const [value, setValue] = useState<ProgressionRule | null>(rule);
    return (
      <Sheet
        label="Progression rule"
        render={(visible, onClose) =>
          visible ? (
            <RuleSheet
              exerciseName={exercise.name!}
              value={value}
              onChange={setValue}
              onClose={onClose}
              units="metric"
              plannedWeightKg={60}
            />
          ) : null
        }
      />
    );
  },
};
export const RestAlertsPrompt: Story = {
  render: (_args) => (
    <>
      <AlertsPrompt hasCompletedSet />
      {Platform.OS === 'web' ? (
        <Text className="text-text-secondary">
          The real rest-alert permission prompt is native-only.
        </Text>
      ) : null}
    </>
  ),
};
export const VolumeTrendCard: Story = {
  render: (_args) => (
    <VolumeTrend
      trend={{
        percentage: 18,
        data: [
          { x: 0, y: 2200 },
          { x: 1, y: 2350 },
          { x: 2, y: 2300 },
          { x: 3, y: 2580 },
          { x: 4, y: 2600 },
        ],
        labels: [
          { positionPercent: 0, label: 'Nov 25' },
          { positionPercent: 50, label: 'Dec 9' },
          { positionPercent: 100, label: 'Dec 23' },
        ],
      }}
    />
  ),
};
export const WeightUnitOverridePicker: Story = {
  render: function Render(_args) {
    const [value, setValue] = useState<WeightUnitOverride | null>(null);
    return (
      <UnitPicker
        label="Exercise weight unit"
        defaultLabel="Use account setting"
        value={value}
        onChange={setValue}
      />
    );
  },
};
export const WorkoutLibraryContent: Story = {
  render: function Render(_args) {
    const [open, setOpen] = useState<Record<string, boolean>>({ 'preview-plan': true });
    return (
      <LibraryContent
        activeFilter="all"
        error={null}
        isLoading={false}
        memberships={memberships}
        openAccordions={open}
        plans={plans}
        searchQuery=""
        templates={templates}
        onArchiveWorkout={asyncActivity}
        onUnarchiveWorkout={asyncActivity}
        onClearSearch={activity}
        onCreateWorkout={activity}
        onOpenPlanMenu={activity}
        onOpenWorkoutMenu={activity}
        onStartWorkout={asyncActivity}
        onPreviewWorkout={activity}
        onToggleAccordion={(id) => setOpen((prev) => ({ ...prev, [id]: !prev[id] }))}
      />
    );
  },
};
export const WorkoutLibrarySkeleton: Story = { render: (_args) => <LibrarySkeleton /> };
export const WorkoutPlanSection: Story = {
  render: function Render(_args) {
    const [open, setOpen] = useState(true);
    return (
      <PlanSection
        section={{
          plan: plans[0],
          workouts: templates.map((template, index) => ({
            template,
            membership: memberships[index],
          })),
        }}
        isOpen={open}
        onToggle={() => setOpen(!open)}
        onPlanMenu={activity}
        onStartWorkout={asyncActivity}
        onPreviewWorkout={activity}
        onWorkoutMenu={activity}
      />
    );
  },
};
export const WorkoutRecommendationList: Story = {
  render: (_args) => <Recommendations recommendations={recommendations} />,
};
export const WorkoutReminderExplainerSheet: Story = {
  render: (_args) => (
    <Sheet
      label="Reminder details"
      render={(visible, onClose) => (
        <Reminder
          reminder={
            visible
              ? {
                  templateId: 'storybook-workout-template',
                  dayIndex: 0,
                  reminderTime: '18:00',
                  leadMinutes: 15,
                  fromPlan: true,
                }
              : null
          }
          onClose={onClose}
        />
      )}
    />
  ),
};
export const WorkoutSessionFeedback: Story = {
  render: (_args) => <Feedback logId={history.id} initiallyOpen />,
};
export const WorkoutSessionInsights: Story = {
  render: (_args) => <Insights logId={history.id} startedAt={Date.now() - 60 * 60 * 1000} />,
};
export const WorkoutSummaryProgression: Story = {
  render: (_args) => <Progression logId={history.id} />,
};
export const WorkoutTodayCard: Story = {
  render: (_args) => <Today onPreview={activity} onDiscard={activity} onStartEmpty={activity} />,
};
function TodayModalsFixture() {
  const actions = useWorkoutTodayActions({ triggerConfetti: activity });
  return (
    <Sheet
      label="Discard interrupted workout"
      render={(visible, onClose) => (
        <TodayModals
          actions={{
            ...actions,
            isDiscardInterruptedConfirmVisible: visible,
            closeDiscardConfirm: onClose,
            confirmDiscardInterrupted: async () => {
              activity('discard');
              onClose();
            },
          }}
        />
      )}
    />
  );
}

export const WorkoutTodayModals: Story = { render: (_args) => <TodayModalsFixture /> };
