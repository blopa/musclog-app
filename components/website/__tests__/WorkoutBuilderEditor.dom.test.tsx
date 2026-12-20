import { fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';

import WorkoutBuilderEditor from '@/components/website/WorkoutBuilderEditor.web';
import type { WorkoutBuilderCatalogueItem } from '@/utils/workoutBuilder/catalogue';
import {
  createWorkoutBuilderDraft,
  type WorkoutBuilderDraft,
} from '@/utils/workoutBuilder/contract';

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
  { slug: 'Bench_Press', name: 'Bench press', equipment: 'barbell', muscleGroup: 'chest' },
  { slug: 'Goblet_Squat', name: 'Goblet squat', equipment: 'dumbbell', muscleGroup: 'legs' },
];

beforeEach(() => window.localStorage.clear());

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
