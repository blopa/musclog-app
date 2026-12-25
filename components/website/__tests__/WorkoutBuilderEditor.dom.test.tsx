import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useState } from 'react';

import { useWorkoutBuilderDraft } from '@/components/website/workoutBuilder/useWorkoutBuilderDraft';
import WorkoutBuilderEditor from '@/components/website/WorkoutBuilderEditor';
import WorkoutBuilderHandoff from '@/components/website/WorkoutBuilderHandoff';
import * as browserDownload from '@/utils/browserDownload';
import * as opticalContainer from '@/utils/optical/container';
import * as opticalGif from '@/utils/optical/qrGif';
import type { WorkoutBuilderCatalogueItem } from '@/utils/workoutBuilder/catalogue';
import {
  createWorkoutBuilderDraft,
  type WorkoutBuilderDraft,
} from '@/utils/workoutBuilder/contract';

jest.mock('@/components/optical/OpticalQrCanvas', () =>
  jest.requireActual('@/components/optical/OpticalQrCanvas.web')
);

jest.mock('react-i18next', () => {
  const builder = jest.requireActual('@/lang/locales/en-us/websiteToolWorkoutBuilder.json');
  const tools = jest.requireActual('@/lang/locales/en-us/websiteTools.json');
  const copy = { ...builder, ...tools };
  const translate = (key: string, options: Record<string, unknown> = {}) => {
    const value = key
      .split('.')
      .reduce<unknown>((node, part) => (node as Record<string, unknown> | undefined)?.[part], copy);

    return typeof value === 'string'
      ? value.replace(/\{\{(\w+)\}\}/g, (_match, name) => String(options[name]))
      : key;
  };

  return {
    Trans: ({ i18nKey }: { i18nKey: string }) => i18nKey,
    useTranslation: (_namespace?: string, options?: { keyPrefix?: string }) => ({
      t: (key: string, values?: Record<string, unknown>) =>
        translate(options?.keyPrefix ? `${options.keyPrefix}.${key}` : key, values),
      i18n: { language: 'en-US', resolvedLanguage: 'en-US' },
    }),
  };
});

jest.mock('expo-crypto', () => {
  let count = 0;

  return { randomUUID: () => `id-${(count += 1)}` };
});

const CATALOGUE: WorkoutBuilderCatalogueItem[] = [
  {
    slug: 'Bench_Press',
    name: 'Bench press',
    equipment: 'barbell',
    muscleGroup: 'chest',
    searchText: 'bench press barbell chest',
  },
  {
    slug: 'Goblet_Squat',
    name: 'Goblet squat',
    equipment: 'dumbbell',
    muscleGroup: 'legs',
    searchText: 'goblet squat dumbbell legs',
  },
];

beforeEach(() => window.localStorage.clear());
afterEach(() => jest.restoreAllMocks());

function renderEditor(start = createWorkoutBuilderDraft()) {
  let latest = start;
  function EditorHarness() {
    const [draft, setDraft] = useState(start);

    return (
      <WorkoutBuilderEditor
        draft={draft}
        exercises={CATALOGUE}
        onDraftChange={(value: WorkoutBuilderDraft) => {
          latest = value;
          setDraft(value);
        }}
      />
    );
  }

  render(<EditorHarness />);

  return () => latest;
}

it('builds a workout using filtered catalogue and keyboard-accessible custom exercise input', () => {
  const draft = renderEditor();
  fireEvent.change(screen.getByLabelText('Workout name'), { target: { value: 'Monday training' } });
  fireEvent.change(screen.getByLabelText('Filter by equipment'), { target: { value: 'dumbbell' } });
  expect(screen.queryByRole('button', { name: 'Add Bench press' })).toBeNull();

  const search = screen.getByRole('searchbox', { name: 'Find an exercise' });
  fireEvent.change(search, { target: { value: 'goblet' } });
  fireEvent.keyDown(search, { key: 'Enter' });
  const custom = screen.getByLabelText('Add a custom exercise');
  fireEvent.change(custom, { target: { value: 'Sandbag carry' } });
  fireEvent.keyDown(custom, { key: 'Enter' });

  fireEvent.click(screen.getByRole('button', { name: 'Move Sandbag carry up' }));
  expect(draft().name).toBe('Monday training');
  expect(draft().workouts[0].exercises.map((exercise) => exercise.name)).toEqual([
    'Sandbag carry',
    'Goblet squat',
  ]);
  expect(draft().workouts[0].exercises[1].slug).toBe('Goblet_Squat');
});

it('preserves a named workout when turning it into a weekly plan with Monday-first indices', () => {
  const draft = renderEditor({ ...createWorkoutBuilderDraft(), name: 'Full body' });
  fireEvent.click(screen.getByRole('button', { name: /Make it a plan/ }));
  expect(draft().mode).toBe('weekly');
  expect(draft().workouts[0].name).toBe('Full body');
  fireEvent.click(screen.getByRole('button', { name: '1. Full body' }));
  fireEvent.click(screen.getByRole('button', { name: 'Monday' }));
  fireEvent.click(screen.getByRole('button', { name: 'Sunday' }));
  expect(draft().workouts[0].days).toEqual([0, 6]);
  fireEvent.click(screen.getByRole('radio', { name: 'Rotating plan' }));
  expect(draft().mode).toBe('rotation');
  expect(screen.queryByRole('group', { name: 'Training days' })).toBeNull();
});

it('keeps loads in kilograms while showing them in the shared tools unit', () => {
  const draft = renderEditor();
  fireEvent.click(screen.getByRole('button', { name: 'Add Bench press' }));
  const load = screen.getByLabelText('Bench press, set 1: load in kg');
  fireEvent.change(load, { target: { value: '12,5' } });
  fireEvent.blur(load);
  fireEvent.change(screen.getByLabelText('Bench press, set 1: reps'), { target: { value: '8' } });
  fireEvent.change(screen.getByLabelText('Bench press, set 1: rest seconds'), {
    target: { value: '0' },
  });
  expect(draft().workouts[0].exercises[0].sets[0]).toEqual({
    reps: 8,
    weightKg: 12.5,
    restSeconds: 0,
  });

  fireEvent.click(screen.getByRole('radio', { name: /lb/ }));
  expect(draft().workouts[0].exercises[0].sets[0].weightKg).toBe(12.5);
  expect((screen.getByLabelText('Bench press, set 1: load in lb') as HTMLInputElement).value).toBe(
    '27.56'
  );

  fireEvent.click(screen.getByRole('button', { name: 'Add set to Bench press' }));
  expect(draft().workouts[0].exercises[0].sets).toHaveLength(4);
});

it('deep-copies sets when duplicating an exercise in the editor', () => {
  const draft = renderEditor();
  fireEvent.click(screen.getByRole('button', { name: 'Add Bench press' }));
  fireEvent.click(screen.getByRole('button', { name: 'Duplicate Bench press' }));

  const repsInputs = screen.getAllByLabelText('Bench press, set 1: reps');
  expect(repsInputs).toHaveLength(2);
  fireEvent.change(repsInputs[1], { target: { value: '15' } });

  expect(draft().workouts[0].exercises[0].sets[0].reps).toBe(10);
  expect(draft().workouts[0].exercises[1].sets[0].reps).toBe(15);
});

it('uses effectiveDraftName for downloads and aborts stale GIF work when the draft changes', async () => {
  const draftA: WorkoutBuilderDraft = {
    name: '',
    mode: 'workout',
    workouts: [
      {
        id: 'w-1',
        name: 'Upper Body A',
        days: [],
        exercises: [
          {
            id: 'ex-1',
            name: 'Custom Lift',
            notes: '',
            sets: [{ reps: 8 }],
          },
        ],
      },
    ],
  };
  const draftB: WorkoutBuilderDraft = {
    ...draftA,
    workouts: [{ ...draftA.workouts[0], name: 'Upper Body B' }],
  };

  const downloadTextSpy = jest.spyOn(browserDownload, 'downloadTextFile').mockImplementation();
  const downloadBlobSpy = jest.spyOn(browserDownload, 'downloadBlob').mockImplementation();
  jest
    .spyOn(opticalContainer, 'packOpticalContainer')
    .mockResolvedValue({ container: new Uint8Array([1, 2, 3]) } as never);

  let resolveGif!: (gif: Uint8Array<ArrayBuffer>) => void;
  let capturedSignal: AbortSignal | undefined;
  jest.spyOn(opticalGif, 'buildOpticalGif').mockImplementation(
    (_container, _preset, options) =>
      new Promise((resolve) => {
        capturedSignal = options?.signal;
        resolveGif = resolve;
      })
  );

  const { rerender, unmount } = render(<WorkoutBuilderHandoff draft={draftA} />);
  fireEvent.click(screen.getByRole('button', { name: 'Download workout file' }));
  await waitFor(() => expect(downloadTextSpy).toHaveBeenCalledTimes(1));
  expect(downloadTextSpy.mock.calls[0][0]).toBe('upper-body-a.musclog.json');

  fireEvent.click(screen.getByRole('button', { name: 'Download QR GIF' }));
  await waitFor(() => expect(capturedSignal).toBeDefined());
  expect(capturedSignal?.aborted).toBe(false);

  rerender(<WorkoutBuilderHandoff draft={draftB} />);
  expect(capturedSignal?.aborted).toBe(true);

  await act(async () => {
    resolveGif(new Uint8Array([71, 73, 70]));
  });
  expect(downloadBlobSpy).not.toHaveBeenCalled();

  unmount();
});

it('probes localStorage availability on hydration', () => {
  jest.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new Error('QuotaExceededError');
  });

  function ProbeHarness() {
    const { ready, storageAvailable } = useWorkoutBuilderDraft();
    return <span data-testid="probe">{`${String(ready)}:${String(storageAvailable)}`}</span>;
  }

  render(<ProbeHarness />);
  expect(screen.getByTestId('probe').textContent).toBe('true:false');
});
