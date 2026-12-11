import {
  exerciseTypeOf,
  isMuscleTab,
  PICKER_MUSCLE_GROUPS,
  PICKER_TABS,
} from '@/components/modals/exercisePicker/exercisePickerModel';
import type { MuscleGroup } from '@/database/models/Exercise';
import { MUSCLE_GROUP_FAMILY } from '@/database/models/muscleGroupFamily';

describe('PICKER_MUSCLE_GROUPS', () => {
  it('gives every muscle tab at least one group', () => {
    PICKER_TABS.filter(isMuscleTab).forEach((tab) => {
      expect(PICKER_MUSCLE_GROUPS[tab].length).toBeGreaterThan(0);
    });
  });

  it('treats only the muscle tabs as muscle filters', () => {
    expect(PICKER_TABS.filter(isMuscleTab)).toEqual(['chest', 'back', 'legs', 'arms']);
    expect(isMuscleTab('all')).toBe(false);
    expect(isMuscleTab('frequent')).toBe(false);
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
