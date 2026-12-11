import {
  emptyGroups,
  exerciseTypeOf,
  normalizeMuscleGroup,
} from '@/components/modals/exercisePicker/exercisePickerModel';

describe('normalizeMuscleGroup', () => {
  it.each([
    ['chest', 'chest'],
    ['Lats', 'back'],
    ['quadriceps', 'legs'],
    ['glutes', 'legs'],
    ['biceps', 'arms'],
    ['shoulders', 'arms'],
  ])('maps %s to the %s tab', (group, tab) => {
    expect(normalizeMuscleGroup(group)).toBe(tab);
  });

  it.each(['core', 'abdomen', 'full_body', ''])('leaves %s to the All tab only', (group) => {
    expect(normalizeMuscleGroup(group)).toBeNull();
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

describe('emptyGroups', () => {
  it('gives every tab its own empty list', () => {
    const groups = emptyGroups<string>();

    groups.all.push('x');

    expect(Object.keys(groups)).toEqual(['all', 'chest', 'back', 'legs', 'arms']);
    expect(groups.chest).toEqual([]);
  });
});
