import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Meta, StoryObj } from '@storybook/react-native';
import { Button } from 'platework/src/components/Button';
import { type ReactNode, useEffect, useState } from 'react';
import { View } from 'react-native';
import { action } from 'storybook/actions';

import {
  ExerciseActionChips as ActionChips,
  ExerciseThumbnail as Thumbnail,
} from '@/components/workout/session/ExerciseHeader';
import {
  ExerciseNotes as Notes,
  type SessionNote,
} from '@/components/workout/session/ExerciseNotes';
import { FirstSessionTip as SessionTip } from '@/components/workout/session/FirstSessionTip';
import {
  GuidanceBadgeLine as BadgeLine,
  GuidanceSummary as Guidance,
} from '@/components/workout/session/GuidanceSummary';
import {
  GuidedCompleteButton as CompleteButton,
  GuidedExerciseView as Guided,
} from '@/components/workout/session/GuidedExerciseView';
import { InlineExerciseCard as InlineCard } from '@/components/workout/session/InlineExerciseCard';
import {
  InlineSetRow as SetRow,
  SetTableHeader as TableHeader,
} from '@/components/workout/session/InlineSetRow';
import { ProgressionWhySheet as WhySheet } from '@/components/workout/session/ProgressionWhySheet';
import { RestGame as Game } from '@/components/workout/session/RestGame';
import { RestTimerBar as RestTimer } from '@/components/workout/session/RestTimerBar';
import { RirQuickPick as RirPicker } from '@/components/workout/session/RirQuickPick';
import { buildSessionBlocks } from '@/components/workout/session/sessionModel';
import { SessionTopBar as TopBar } from '@/components/workout/session/SessionTopBar';
import { SessionVoiceRow as VoiceRow } from '@/components/workout/session/SessionVoiceRow';
import { SetDetailsSheet as DetailsSheet } from '@/components/workout/session/SetDetailsSheet';
import { draftFromSet } from '@/components/workout/session/setDraft';
import { VoiceLogSetSheet as VoiceSheet } from '@/components/workout/session/VoiceLogSetSheet';
import { WorkoutVoiceControl as VoiceControl } from '@/components/workout/session/WorkoutVoiceControl';
import { WorkTimerBar as WorkTimer } from '@/components/workout/session/WorkTimerBar';
import { WorkoutTrainingView as TrainingView } from '@/components/workout/WorkoutTrainingView';
import { WORKOUT_FIRST_TIP_SEEN } from '@/constants/misc';
import type Exercise from '@/database/models/Exercise';
import type { EnrichedWorkoutLogSet } from '@/database/services/WorkoutService';
import { WorkoutService } from '@/database/services/WorkoutService';
import type {
  SessionDraft,
  useWorkoutSessionController,
} from '@/hooks/useWorkoutSessionController';
import { defaultProgressionRule } from '@/utils/progressionRuleSchema';

const meta = { title: 'Workout/Session' } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;
const activity = action('session action');
const asyncActivity = async (...args: unknown[]) => {
  activity(...args);
};

const rule = defaultProgressionRule('double_progression');
const exercise = {
  id: 'preview-bench',
  name: 'Barbell Bench Press',
  equipmentType: 'barbell',
  muscleGroup: 'chest',
  imageUrl: '',
} as Exercise;
const notes: SessionNote[] = [
  { kind: 'pinned', text: 'Keep your shoulder blades together.' },
  { kind: 'session', text: 'Paused at chest for every rep.' },
];
const initialSets: EnrichedWorkoutLogSet[] = Array.from({ length: 3 }, (_, i) => ({
  id: 's' + (i + 1),
  logExerciseId: 'preview-log-exercise',
  exerciseId: exercise.id,
  reps: i === 0 ? 10 : 8,
  weight: 60,
  setType: 'normal',
  setOrder: i,
  restTimeAfter: 90,
  repsInReserve: 2,
  rirRecorded: i === 0,
  completionStatus: i === 0 ? 'performed' : 'planned',
  isSkipped: false,
  createdAt: Date.now(),
  updatedAt: Date.now(),
  progressionJson: JSON.stringify(rule),
}));
const block = buildSessionBlocks(initialSets)[0];
const defaultDraft: SessionDraft = { weight: '60', reps: '8', rir: '2', rpe: '8', partials: '0' };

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

function SessionVoice() {
  return (
    <VoiceControl
      onTranscript={(text) => {
        activity(text);
        return true;
      }}
      frameHeight={600}
      belowHeight={0}
      compact
    />
  );
}

export const ExerciseThumbnail: Story = { render: (_args) => <Thumbnail exercise={exercise} /> };
export const ExerciseActionChips: Story = {
  render: (_args) => <ActionChips warmup="add" canSwap onAction={activity} />,
};
export const ExerciseNotes: Story = {
  render: (_args) => <Notes notes={notes} onPress={activity} />,
};
// This story is mounted only in the isolated Storybook runtime. Restore the
// seeded service and ephemeral preference when leaving the story.
function FirstSessionTipFixture() {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let live = true;
    const original = WorkoutService.getCompletedWorkoutCount;
    let previous: string | null = null;
    const initialize = async () => {
      previous = await AsyncStorage.getItem(WORKOUT_FIRST_TIP_SEEN);
      if (!live) {
        return;
      }

      await AsyncStorage.removeItem(WORKOUT_FIRST_TIP_SEEN);
      if (!live) {
        return;
      }

      WorkoutService.getCompletedWorkoutCount = async () => 0;
      setReady(true);
    };

    void initialize();
    return () => {
      live = false;
      WorkoutService.getCompletedWorkoutCount = original;
      if (previous != null) {
        void AsyncStorage.setItem(WORKOUT_FIRST_TIP_SEEN, previous);
      } else {
        void AsyncStorage.removeItem(WORKOUT_FIRST_TIP_SEEN);
      }
    };
  }, []);
  return ready ? <SessionTip view="guided" /> : null;
}

export const FirstSessionTip: Story = { render: (_args) => <FirstSessionTipFixture /> };
export const GuidanceBadgeLine: Story = {
  render: (_args) => (
    <View className="gap-2">
      {(['rule', 'suggested', 'holding', 'learning', 'attention'] as const).map((state) => (
        <BadgeLine key={state} state={state} rule={state === 'rule' ? rule : null} />
      ))}
    </View>
  ),
};
export const GuidanceSummary: Story = {
  render: (_args) => (
    <Guidance state="rule" rule={rule} units="metric" onWhy={activity} onRevert={activity} />
  ),
};
export const GuidedExerciseView: Story = {
  render: function Render(_args) {
    const [values, setValues] = useState(defaultDraft);
    return (
      <Guided
        block={block}
        exercise={exercise}
        row={block.rows[1]}
        values={values}
        draft={values}
        state="rule"
        units="metric"
        weightStep={2.5}
        exerciseIndex={1}
        exerciseCount={5}
        notes={notes}
        warmup="add"
        busy={false}
        onPreviousExercise={activity}
        onNextExercise={activity}
        onWhy={activity}
        onRevert={activity}
        onAction={activity}
        onEdit={(patch) => setValues((prev) => ({ ...prev, ...patch }))}
        onDetails={activity}
        onAddSet={activity}
      />
    );
  },
};
export const GuidedCompleteButton: Story = {
  render: function Render(_args) {
    const [done, setDone] = useState(false);
    return (
      <CompleteButton setId="preview-set" done={done} busy={false} onPress={() => setDone(!done)} />
    );
  },
};
function InlineFixture() {
  const [sets, setSets] = useState(initialSets);
  const [drafts, setDrafts] = useState<Record<string, Partial<SessionDraft>>>({});
  const b = buildSessionBlocks(sets)[0];
  return (
    <InlineCard
      block={b}
      exercise={exercise}
      state="rule"
      units="metric"
      isCurrent
      currentSetId={b.focus.id}
      drafts={drafts}
      valuesFor={(id) => ({
        ...draftFromSet(
          sets.find((s) => s.id === id)!,
          'metric',
          'en-US'
        ),
        ...drafts[id],
      })}
      notes={notes}
      warmup="add"
      busy={false}
      onWhy={activity}
      onRevert={activity}
      onAction={activity}
      onEdit={(id, patch) => setDrafts((prev) => ({ ...prev, [id]: { ...prev[id], ...patch } }))}
      onComplete={(id) =>
        setSets((prev) =>
          prev.map((s) =>
            s.id === id
              ? {
                  ...s,
                  completionStatus: s.completionStatus === 'performed' ? 'planned' : 'performed',
                  isSkipped: false,
                }
              : s
          )
        )
      }
      onSkip={(id) =>
        setSets((prev) =>
          prev.map((s) =>
            s.id === id ? { ...s, completionStatus: 'skipped', isSkipped: true } : s
          )
        )
      }
      onDetails={activity}
      onAddSet={() =>
        setSets((prev) => [
          ...prev,
          { ...initialSets[1], id: 's' + (prev.length + 1), setOrder: prev.length },
        ])
      }
    />
  );
}

export const InlineExerciseCard: Story = { render: (_args) => <InlineFixture /> };
export const SetTableHeader: Story = { render: (_args) => <TableHeader weightUnit="kg" /> };
export const InlineSetRow: Story = {
  render: function Render(_args) {
    const [values, setValues] = useState(defaultDraft);
    const [row, setRow] = useState(block.rows[1]);
    return (
      <>
        <TableHeader weightUnit="kg" />
        <SetRow
          row={row}
          values={values}
          draft={values}
          units="metric"
          isCurrent
          busy={false}
          onEdit={(patch) => setValues((prev) => ({ ...prev, ...patch }))}
          onComplete={() =>
            setRow((prev) => ({
              ...prev,
              set: {
                ...prev.set,
                completionStatus:
                  prev.set.completionStatus === 'performed' ? 'planned' : 'performed',
                isSkipped: false,
              },
            }))
          }
          onSkip={() =>
            setRow((prev) => ({
              ...prev,
              set: { ...prev.set, completionStatus: 'skipped', isSkipped: true },
            }))
          }
          onDetails={activity}
        />
      </>
    );
  },
};
export const ProgressionWhySheet: Story = {
  render: (_args) => (
    <Sheet
      label="Why these targets?"
      render={(visible, onClose) =>
        visible ? (
          <WhySheet
            exerciseName={exercise.name!}
            state="rule"
            rule={rule}
            prescription={null}
            units="metric"
            isBarLoaded
            canEditPlan
            canRevert={false}
            onClose={onClose}
            onRevert={activity}
            onPlates={activity}
            onEditGym={activity}
            onEditPlan={activity}
            onEditTarget={activity}
          />
        ) : null
      }
    />
  ),
};
export const RestGame: Story = { render: (_args) => <Game /> };
function TimerFixture({ work = false }: { work?: boolean }) {
  const [seconds, setSeconds] = useState(90);
  const [remaining, setRemaining] = useState(work ? 0 : 45);
  const [restId, setRestId] = useState(1);
  const [expanded, setExpanded] = useState(true);
  useEffect(() => {
    const timer = setInterval(() => setRemaining((value) => Math.max(0, value - 1)), 1000);
    return () => clearInterval(timer);
  }, []);
  const start = () => {
    setRemaining(seconds);
    setRestId((i) => i + 1);
  };

  const stop = () => setRemaining(0);
  if (work) {
    return (
      <WorkTimer
        mode={remaining > 0 ? 'running' : 'ready'}
        seconds={seconds}
        remaining={remaining}
        onAdjust={(direction) => setSeconds((s) => Math.max(5, s + direction * 5))}
        onStart={start}
        onStop={stop}
        onClose={stop}
      />
    );
  }

  return (
    <RestTimer
      remaining={remaining}
      restId={restId}
      total={seconds}
      defaultRest={90}
      expanded={expanded}
      onToggleExpanded={() => setExpanded(!expanded)}
      onStart={start}
      onStop={stop}
      onAdjust={(delta) => {
        setSeconds((s) => Math.max(5, s + delta));
        setRemaining((r) => Math.max(0, r + delta));
      }}
      onOpenWorkTimer={activity}
    />
  );
}

export const RestTimerBar: Story = { render: (_args) => <TimerFixture /> };
export const RirQuickPick: Story = {
  render: function Render(_args) {
    const [value, setValue] = useState('2');
    return <RirPicker value={value} onChange={setValue} />;
  },
};
export const SessionTopBar: Story = {
  render: function Render(_args) {
    const [view, setView] = useState<'guided' | 'inline'>('guided');
    return (
      <TopBar
        title="Push day"
        duration="24:18"
        done={8}
        total={16}
        view={view}
        onViewChange={setView}
        onPause={activity}
        onMore={activity}
      />
    );
  },
};
export const SessionVoiceRow: Story = {
  render: (_args) => (
    <VoiceRow handedness="right" voice={<SessionVoice />}>
      <Button label="Complete set" onPress={activity} />
    </VoiceRow>
  ),
};
export const SetDetailsSheet: Story = {
  render: function Render(_args) {
    const [draft, setDraft] = useState(defaultDraft);
    return (
      <Sheet
        label="Set details"
        render={(visible, onClose) =>
          visible ? (
            <DetailsSheet
              title="Set 2"
              draft={draft}
              locale="en-US"
              editable
              canSkip
              busy={false}
              onChange={(patch) => setDraft((prev) => ({ ...prev, ...patch }))}
              initialSetNote="Controlled tempo"
              onSaveNote={asyncActivity}
              onSkip={onClose}
              onRemove={onClose}
              onClose={onClose}
            />
          ) : null
        }
      />
    );
  },
};
export const VoiceLogSetSheet: Story = {
  render: (_args) => (
    <Sheet
      label="Review voice result"
      render={(visible, onClose) => (
        <VoiceSheet
          visible={visible}
          exerciseName={exercise.name!}
          setLabel="Set 2"
          units="metric"
          initialDraft={defaultDraft}
          locale="en-US"
          busy={false}
          manual={false}
          onSave={async (values) => {
            activity(values);
            onClose();
            return true;
          }}
          onClose={onClose}
        />
      )}
    />
  ),
};
export const WorkoutVoiceControl: Story = { render: (_args) => <SessionVoice /> };
export const WorkTimerBar: Story = { render: (_args) => <TimerFixture work /> };

function TrainingFixture() {
  const [sets, setSets] = useState(initialSets);
  const [selected, setSelected] = useState<string>();
  const [view, setView] = useState<'inline' | 'guided'>('inline');
  const [drafts, setDrafts] = useState<Record<string, Partial<SessionDraft>>>({});
  const [restSeconds, setRemaining] = useState(0);
  const [restTotal, setTotal] = useState(90);
  const [restId, setRestId] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setRemaining((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(timer);
  }, []);
  const setStatus = (id: string, status: 'performed' | 'skipped' | 'planned') => {
    setSets((prev) =>
      prev.map((set) =>
        set.id === id ? { ...set, completionStatus: status, isSkipped: status === 'skipped' } : set
      )
    );
    return Promise.resolve(true);
  };

  const controller: ReturnType<typeof useWorkoutSessionController> = {
    view,
    changeView: async (value) => setView(value),
    drafts,
    edit: (id, patch) => setDrafts((prev) => ({ ...prev, [id]: { ...prev[id], ...patch } })),
    complete: async (id, values) => {
      activity(values);
      return setStatus(
        id,
        sets.find((s) => s.id === id)?.completionStatus === 'performed' ? 'planned' : 'performed'
      );
    },
    skip: (id) => setStatus(id, 'skipped'),
    unskip: (id) => setStatus(id, 'planned'),
    revert: async () => true,
    clearValueDrafts: () => setDrafts({}),
    finish: async () => true,
    discard: async () => true,
    startRest: async (seconds) => {
      setTotal(seconds);
      setRemaining(seconds);
      setRestId((id) => id + 1);
    },
    stopRest: async () => setRemaining(0),
    adjustRest: async (delta) => setRemaining((s) => Math.max(0, s + delta)),
    restTotal,
    restId,
    busy: false,
    error: null,
    defaultRest: 90,
    restSeconds,
  };
  return (
    <View style={{ height: 640 }}>
      <TopBar
        title="Push day"
        duration="24:18"
        done={sets.filter((s) => s.completionStatus !== 'planned').length}
        total={sets.length}
        view={view}
        onViewChange={setView}
        onPause={activity}
        onMore={activity}
      />
      <TrainingView
        sets={sets}
        exercises={[exercise]}
        controller={controller}
        selectedLogExerciseId={selected}
        onSelect={setSelected}
        onAction={activity}
        onWarmups={activity}
        onAddSet={() =>
          setSets((prev) => [
            ...prev,
            { ...initialSets[1], id: 's' + Date.now(), setOrder: prev.length },
          ])
        }
        onRemoveSet={(id) => setSets((prev) => prev.filter((s) => s.id !== id))}
        onSaveSetNote={asyncActivity}
        onAddExercise={activity}
        onFinish={activity}
      />
    </View>
  );
}

export const WorkoutTrainingView: Story = { render: (_args) => <TrainingFixture /> };
