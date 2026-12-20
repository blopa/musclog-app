import { getWorkoutBuilderCatalogue } from '@/utils/workoutBuilder/catalogue';
import {
  createWorkoutBuilderDraft,
  readWorkoutBuilderDraft,
  validateWorkoutBuilderDraft,
} from '@/utils/workoutBuilder/contract';

import {
  addWorkout,
  cloneExercise,
  displayWeight,
  downloadName,
  duplicateItem,
  filterExercises,
  moveItem,
  setMode,
  starterDraft,
  STARTERS,
  toggleDay,
  weightKgFromDisplay,
} from '../workoutBuilderModel';

const workoutName = (number: number) => `Workout ${number}`;
const items = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];

describe('workout builder model', () => {
  it('reorders and duplicates without touching the list at its edges', () => {
    expect(moveItem(items, 'b', -1).map((item) => item.id)).toEqual(['b', 'a', 'c']);
    expect(moveItem(items, 'a', -1).map((item) => item.id)).toEqual(['a', 'b', 'c']);
    expect(duplicateItem(items, 'a', 'd').map((item) => item.id)).toEqual(['a', 'd', 'b', 'c']);
    expect(toggleDay(toggleDay([4], 0), 4)).toEqual([0]);
  });

  it('deep-copies sets when duplicating or cloning an exercise', () => {
    const original = {
      id: 'ex-1',
      name: 'Bench Press',
      notes: '',
      sets: [{ reps: 8, weightKg: 60 }],
    };
    const duplicated = duplicateItem([original], 'ex-1', 'ex-2');
    duplicated[1].sets[0].reps = 12;
    expect(original.sets[0].reps).toBe(8);

    const cloned = cloneExercise(original, 'ex-3');
    cloned.sets[0].weightKg = 80;
    expect(original.sets[0].weightKg).toBe(60);
  });

  it('filters catalogue exercises using precomputed searchText', () => {
    const catalogue = getWorkoutBuilderCatalogue();
    const results = filterExercises(catalogue, {
      query: 'goblet kettlebell',
      muscle: 'legs',
      equipment: 'kettlebell',
    });
    expect(results.some((item) => item.slug === 'Goblet_Squat')).toBe(true);
    expect(filterExercises(catalogue, { query: 'goblet', muscle: 'chest', equipment: '' })).toEqual(
      []
    );
  });

  it('converts typed loads at the display edge only', () => {
    expect(displayWeight(12.5, 'imperial')).toBe(27.56);
    expect(displayWeight(undefined, 'metric')).toBeUndefined();
    expect(weightKgFromDisplay(12.5, 'metric')).toBe(12.5);
    expect(weightKgFromDisplay(undefined, 'imperial')).toBeUndefined();
  });

  it('names the file after the workout', () => {
    expect(downloadName('  Push / Pull ')).toBe('push-pull.musclog.json');
    expect(downloadName('  ')).toBe('workout.musclog.json');
    expect(downloadName('Push / Pull', 'gif')).toBe('push-pull.musclog.gif');
  });

  it('turns a single workout into a plan the contract accepts', () => {
    const named = { ...createWorkoutBuilderDraft(), name: 'Full body' };
    const plan = addWorkout(named, { id: 'two', name: '', days: [], exercises: [] }, workoutName);

    expect(plan.mode).toBe('weekly');
    expect(plan.workouts.map((workout) => workout.name)).toEqual(['Full body', '']);
    expect(setMode(named, 'rotation', workoutName).workouts[0].name).toBe('Full body');
    expect(readWorkoutBuilderDraft(plan)).not.toBeNull();
  });

  it.each(STARTERS)('builds a starter that is ready to send: $titleKey', (starter) => {
    const draft = starterDraft(starter, getWorkoutBuilderCatalogue(), (key) => key);

    expect(validateWorkoutBuilderDraft(draft)).toBeNull();
    expect(draft.workouts.map((workout) => workout.exercises.length)).toEqual(
      starter.workouts.map((workout) => workout.slugs.length)
    );
  });
});
