import { emptyProgressSections } from '@/utils/progressEmptyPeriod';

describe('emptyProgressSections', () => {
  it('names every section when the range holds nothing', () => {
    expect(
      emptyProgressSections({
        weightHistory: [],
        fatHistory: [],
        nutritionHistory: [],
        workoutVolumeHistory: [],
        muscleGroupSets: [],
      })
    ).toEqual(['bodyMetrics', 'nutrition', 'workouts']);
  });

  it('names every section when there is no data object at all', () => {
    expect(emptyProgressSections(null)).toEqual(['bodyMetrics', 'nutrition', 'workouts']);
    expect(emptyProgressSections(undefined)).toEqual(['bodyMetrics', 'nutrition', 'workouts']);
  });

  it('leaves out a section that has any data', () => {
    expect(
      emptyProgressSections({
        weightHistory: [{}],
        fatHistory: [],
        nutritionHistory: [],
        workoutVolumeHistory: [],
        muscleGroupSets: [],
      })
    ).toEqual(['nutrition', 'workouts']);
  });

  it('counts body fat alone as body metrics data', () => {
    expect(
      emptyProgressSections({
        weightHistory: [],
        fatHistory: [{}],
        nutritionHistory: [{}],
        workoutVolumeHistory: [],
        muscleGroupSets: [{}],
      })
    ).toEqual([]);
  });

  it('counts muscle group sets alone as workout data', () => {
    expect(
      emptyProgressSections({
        weightHistory: [{}],
        fatHistory: [],
        nutritionHistory: [{}],
        workoutVolumeHistory: [],
        muscleGroupSets: [{}],
      })
    ).toEqual([]);
  });
});
