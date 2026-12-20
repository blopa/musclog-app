import { fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';

import WorkoutBuilderEditor from '@/components/website/WorkoutBuilderEditor.web';
import {
  createWorkoutBuilderDraft,
  type WorkoutBuilderDraft,
} from '@/utils/workoutBuilder/contract';

const CATALOGUE = [
  { slug: 'Bench_Press', name: 'Bench press', equipment: 'barbell', muscleGroups: ['chest'] },
  {
    slug: 'Goblet_Squat',
    name: 'Goblet squat',
    equipment: 'dumbbell',
    muscleGroups: ['quadriceps'],
  },
];

function renderEditor(start = createWorkoutBuilderDraft()) {
  let latest = start;
  function EditorHarness() {
    const [draft, setDraft] = useState(start);
    return (
      <WorkoutBuilderEditor
        draft={draft}
        exercises={CATALOGUE}
        onDraftChange={(value) => {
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

it('preserves numeric set values and converts weight when switching units', () => {
  const draft = renderEditor();
  fireEvent.click(screen.getByRole('button', { name: 'Add Bench press' }));
  fireEvent.change(screen.getByLabelText('Bench press, set 1: load in kg'), {
    target: { value: '12,5' },
  });
  fireEvent.change(screen.getByLabelText('Bench press, set 1: reps'), { target: { value: '8' } });
  fireEvent.change(screen.getByLabelText('Bench press, set 1: rest seconds'), {
    target: { value: '0' },
  });
  expect(draft().workouts[0].exercises[0].sets[0]).toEqual({
    reps: 8,
    weight: 12.5,
    restSeconds: 0,
  });
  fireEvent.click(screen.getByRole('radio', { name: 'lbs' }));
  expect(draft().units).toBe('lb');
  expect(draft().workouts[0].exercises[0].sets[0].weight).toBeCloseTo(27.5578, 4);
  fireEvent.click(screen.getByRole('button', { name: 'Add set to Bench press' }));
  expect(draft().workouts[0].exercises[0].sets).toHaveLength(4);
});
