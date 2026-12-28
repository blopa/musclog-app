import { nutritionOverviewFigures } from '@/utils/nutritionOverview';

describe('nutritionOverviewFigures', () => {
  it('reports calories and protein left when both are still to go', () => {
    expect(
      nutritionOverviewFigures({
        consumedCalories: 1500,
        consumedProtein: 100,
        goalCalories: 2000,
        goalProtein: 150,
      })
    ).toEqual({ key: 'leftBoth', calories: 500, protein: 50 });
  });

  it('reports only calories left once the protein goal is reached', () => {
    expect(
      nutritionOverviewFigures({
        consumedCalories: 1500,
        consumedProtein: 160,
        goalCalories: 2000,
        goalProtein: 150,
      })
    ).toEqual({ key: 'leftProteinMet', calories: 500, protein: 0 });
  });

  it('reports calories over with protein left', () => {
    expect(
      nutritionOverviewFigures({
        consumedCalories: 2100,
        consumedProtein: 100,
        goalCalories: 2000,
        goalProtein: 150,
      })
    ).toEqual({ key: 'overProteinLeft', calories: 100, protein: 50 });
  });

  it('reports calories over with the protein goal reached', () => {
    expect(
      nutritionOverviewFigures({
        consumedCalories: 2100,
        consumedProtein: 160,
        goalCalories: 2000,
        goalProtein: 150,
      })
    ).toEqual({ key: 'overProteinMet', calories: 100, protein: 0 });
  });

  it('rounds calories and protein to whole numbers', () => {
    expect(
      nutritionOverviewFigures({
        consumedCalories: 1500.4,
        consumedProtein: 100.6,
        goalCalories: 2000,
        goalProtein: 150,
      })
    ).toEqual({ key: 'leftBoth', calories: 500, protein: 49 });
  });

  it('treats exactly reaching the calorie goal as not over', () => {
    expect(
      nutritionOverviewFigures({
        consumedCalories: 2000,
        consumedProtein: 160,
        goalCalories: 2000,
        goalProtein: 150,
      })
    ).toEqual({ key: 'leftProteinMet', calories: 0, protein: 0 });
  });

  it('returns null when nothing has been logged', () => {
    expect(
      nutritionOverviewFigures({
        consumedCalories: 0,
        consumedProtein: 0,
        goalCalories: 2000,
        goalProtein: 150,
      })
    ).toBeNull();
  });

  it('returns null when there is no calorie goal', () => {
    expect(
      nutritionOverviewFigures({
        consumedCalories: 1500,
        consumedProtein: 100,
        goalCalories: 0,
        goalProtein: 150,
      })
    ).toBeNull();
  });
});
