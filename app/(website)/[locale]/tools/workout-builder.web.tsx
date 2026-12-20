import { useMemo, useState, useSyncExternalStore } from 'react';

import { useWebsiteHref } from '@/components/website/useWebsiteHref';
import { BODY_TEXT, INPUT_BORDER } from '@/components/website/websiteColors';
import { fixedMetadataFor } from '@/components/website/websiteMetadata';
import websiteRoutes from '@/components/website/websiteRoutes.json';
import { WebApplicationJsonLd } from '@/components/website/WebsiteStructuredData';
import WorkoutBuilderEditor from '@/components/website/WorkoutBuilderEditor.web';
import WorkoutBuilderHandoff from '@/components/website/WorkoutBuilderHandoff.web';
import { getWorkoutBuilderCatalogue } from '@/utils/workoutBuilder/catalogue';
import {
  createWorkoutBuilderDraft,
  readWorkoutBuilderDraft,
  type WorkoutBuilderDraft,
} from '@/utils/workoutBuilder/contract';

const STORAGE_KEY = 'musclog.workout-builder.v1';
const PATH = websiteRoutes.toolWorkoutBuilder.path;
const TITLE = 'Workout Builder';
const DESCRIPTION =
  'Build one workout or plan a whole training week. Set your exercises, reps, weights and rest, then send it straight to Musclog. No account needed.';

interface DraftSnapshot {
  draft: WorkoutBuilderDraft;
  ready: boolean;
  storageAvailable: boolean;
}

const SERVER_DRAFT: DraftSnapshot = {
  draft: createWorkoutBuilderDraft(),
  ready: false,
  storageAvailable: true,
};
let browserDraft: DraftSnapshot | undefined;
const listeners = new Set<() => void>();

function loadDraft(): DraftSnapshot {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    let restored: WorkoutBuilderDraft | null = null;
    if (raw) {
      try {
        restored = readWorkoutBuilderDraft(JSON.parse(raw));
      } catch {
        // An older or malformed draft must not prevent a new one from being started.
      }
    }

    return { draft: restored ?? createWorkoutBuilderDraft(), ready: true, storageAvailable: true };
  } catch {
    return { draft: createWorkoutBuilderDraft(), ready: true, storageAvailable: false };
  }
}

function getBrowserDraft(): DraftSnapshot {
  browserDraft ??= loadDraft();
  return browserDraft;
}

function notifyDraft() {
  for (const listener of listeners) {
    listener();
  }
}

function subscribeToDraft(callback: () => void) {
  function handleStorage(event: StorageEvent) {
    if (event.key === STORAGE_KEY || event.key === null) {
      browserDraft = loadDraft();
      callback();
    }
  }

  listeners.add(callback);
  window.addEventListener('storage', handleStorage);
  return () => {
    listeners.delete(callback);
    window.removeEventListener('storage', handleStorage);
  };
}

function getServerDraft() {
  return SERVER_DRAFT;
}

function setDraft(draft: WorkoutBuilderDraft) {
  let storageAvailable = true;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(draft));
  } catch {
    storageAvailable = false;
  }

  browserDraft = { draft, ready: true, storageAvailable };
  notifyDraft();
}

const STARTERS = [
  {
    name: 'Full Body',
    workouts: [['Full Body', ['Goblet_Squat', 'Dumbbell_Bench_Press', 'One-Arm_Dumbbell_Row']]],
  },
  {
    name: 'Upper / Lower',
    workouts: [
      ['Upper Body', ['Dumbbell_Bench_Press', 'One-Arm_Dumbbell_Row', 'Dumbbell_Shoulder_Press']],
      ['Lower Body', ['Leg_Press', 'Romanian_Deadlift', 'Standing_Calf_Raises']],
    ],
  },
  {
    name: 'Push / Pull / Legs',
    workouts: [
      ['Push', ['Dumbbell_Bench_Press', 'Dumbbell_Shoulder_Press']],
      ['Pull', ['Wide-Grip_Lat_Pulldown', 'One-Arm_Dumbbell_Row']],
      ['Legs', ['Goblet_Squat', 'Romanian_Deadlift', 'Standing_Calf_Raises']],
    ],
  },
] as const;

export default function WorkoutBuilderPage() {
  const href = useWebsiteHref();
  const { draft, ready, storageAvailable } = useSyncExternalStore(
    subscribeToDraft,
    getBrowserDraft,
    getServerDraft
  );
  const [undo, setUndo] = useState<WorkoutBuilderDraft | null>(null);
  const catalogue = useMemo(() => getWorkoutBuilderCatalogue(), []);
  const bySlug = useMemo(
    () => new Map(catalogue.map((exercise) => [exercise.slug, exercise])),
    [catalogue]
  );
  const hasExercises = draft.workouts.some((workout) => workout.exercises.length > 0);

  let draftStatus = 'Draft saved in this browser';
  if (!ready) {
    draftStatus = 'Loading your draft…';
  } else if (!storageAvailable) {
    draftStatus = 'Browser storage is unavailable. Send or download before closing.';
  }

  function applyStarter(starter: (typeof STARTERS)[number]) {
    const next = createWorkoutBuilderDraft();
    setUndo(draft);
    setDraft({
      ...next,
      name: starter.name,
      units: draft.units,
      mode: starter.workouts.length === 1 ? 'workout' : 'weekly',
      workouts: starter.workouts.map(([name, slugs], workoutIndex) => ({
        id: `starter-workout-${workoutIndex}`,
        name,
        days: starter.workouts.length === 1 ? [] : [workoutIndex * 2],
        exercises: slugs.flatMap((slug, index) => {
          const exercise = bySlug.get(slug);
          return exercise
            ? [
                {
                  id: `starter-exercise-${workoutIndex}-${index}`,
                  slug,
                  name: exercise.name,
                  equipment: exercise.equipment,
                  muscle: exercise.muscleGroups[0],
                  notes: '',
                  sets: Array.from({ length: 3 }, () => ({ reps: 8, restSeconds: 90 })),
                },
              ]
            : [];
        }),
      })),
    });
  }

  return (
    <main className="pb-20 pt-24">
      <WebApplicationJsonLd name={TITLE} description={DESCRIPTION} path={PATH} />
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <a
          href={href('/tools')}
          className="text-sm font-semibold text-text-secondary hover:underline"
        >
          All tools
        </a>
        <div className="mb-6 mt-3 flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-2xl">
            <h1 className="mb-2 text-4xl font-bold tracking-tight text-text-primary md:text-5xl">
              {TITLE}
            </h1>
            <p className="leading-relaxed" style={{ color: BODY_TEXT }}>
              {DESCRIPTION}
            </p>
          </div>
          <a
            href="#send-workout"
            className="site-key site-tone-primary rounded-control bg-accent-bright px-4 py-3 text-sm font-bold text-text-on-accent"
          >
            Send to phone
          </a>
        </div>

        <div
          className="site-card mb-5 flex flex-wrap items-center justify-between gap-3 rounded-card border p-4"
          style={{ borderColor: INPUT_BORDER }}
        >
          <p className="text-sm text-text-secondary" role="status">
            {draftStatus}
          </p>
          <div className="flex flex-wrap gap-3">
            {undo ? (
              <button
                type="button"
                className="text-sm font-semibold text-accent-primary underline"
                onClick={() => {
                  setDraft(undo);
                  setUndo(null);
                }}
              >
                Undo
              </button>
            ) : null}
            {hasExercises ? (
              <button
                type="button"
                className="text-sm font-semibold text-text-primary underline"
                onClick={() => {
                  setUndo(draft);
                  setDraft(createWorkoutBuilderDraft());
                }}
              >
                Start a new draft
              </button>
            ) : null}
          </div>
          {!hasExercises && ready ? (
            <div className="flex w-full flex-wrap items-center gap-2">
              <span className="mr-1 text-sm font-semibold text-text-primary">
                Start from a template:
              </span>
              {STARTERS.map((starter) => (
                <button
                  key={starter.name}
                  type="button"
                  className="site-card rounded-control border px-3 py-2 text-sm text-text-primary hover:border-accent-primary"
                  style={{ borderColor: INPUT_BORDER }}
                  onClick={() => applyStarter(starter)}
                >
                  {starter.name}
                </button>
              ))}
            </div>
          ) : null}
        </div>

        {ready ? (
          <WorkoutBuilderEditor
            draft={draft}
            onDraftChange={(updated) => {
              setDraft(updated);
              setUndo(null);
            }}
            exercises={catalogue}
          />
        ) : null}
        <section
          id="send-workout"
          className="mt-8 scroll-mt-24"
          aria-label="Send workout to Musclog"
        >
          {ready ? <WorkoutBuilderHandoff draft={draft} /> : null}
        </section>
      </div>
    </main>
  );
}

export async function generateStaticParams() {
  return [{ locale: 'en' }];
}

export const generateMetadata = fixedMetadataFor('toolWorkoutBuilder');
