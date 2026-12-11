import {
  exerciseTypeOf,
  MUSCLE_GROUP_FILTERS,
  PICKER_MUSCLE_GROUPS,
} from '@/components/modals/exercisePicker/exercisePickerModel';
import type { MuscleGroup } from '@/database/models/Exercise';
import { MUSCLE_GROUP_FAMILY } from '@/database/models/muscleGroupFamily';

describe('PICKER_MUSCLE_GROUPS', () => {
  it('gives every tab but All at least one group', () => {
    MUSCLE_GROUP_FILTERS.filter((tab) => tab !== 'all').forEach((tab) => {
      expect(PICKER_MUSCLE_GROUPS[tab as keyof typeof PICKER_MUSCLE_GROUPS].length).toBeGreaterThan(
        0
      );
    });
  });

  it('names only real muscle groups, each on one tab', () => {
    const groups = Object.values(PICKER_MUSCLE_GROUPS).flat() as MuscleGroup[];

    groups.forEach((group) => expect(MUSCLE_GROUP_FAMILY[group]).toBeDefined());
    expect(new Set(groups).size).toBe(groups.length);
  });
});

describe('exerciseTypeOf', () => {
  it('reads bodyweight before anything else', () => {
    expect(exerciseTypeOf('compound', 'Body Weight')).toBe('bodyweight');
  });

  it('falls through compound, machine and isolation', () => {
    expect(exerciseTypeOf('compound', 'barbell')).toBe('compound');
    expect(exerciseTypeOf('isolation', 'machine')).toBe('machine');
    expect(exerciseTypeOf('', '')).toBe('isolation');
  });
});
