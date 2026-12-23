import { setsByMuscleFilter } from '@/utils/muscleGroupSets';

describe('setsByMuscleFilter', () => {
  it('adds up both muscle vocabularies under one group and keeps shoulders apart from arms', () => {
    expect(
      setsByMuscleFilter([
        { muscleGroup: 'shoulders', sets: 9 },
        { muscleGroup: 'biceps', sets: 4 },
        { muscleGroup: 'Triceps', sets: 3 },
        { muscleGroup: 'arms', sets: 1 },
        { muscleGroup: 'mystery', sets: 2 },
      ])
    ).toEqual([
      { muscleGroup: 'shoulders', sets: 9 },
      { muscleGroup: 'arms', sets: 8 },
      { muscleGroup: 'other', sets: 2 },
    ]);
  });
});
