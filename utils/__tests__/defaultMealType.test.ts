import { defaultMealType, defaultTrackedMealType, rememberTrackedLogs } from '../defaultMealType';

const NOW = new Date(2026, 11, 18, 16, 0, 0);
const minutesAgo = (minutes: number) => NOW.getTime() - minutes * 60_000;

describe('defaultMealType', () => {
  beforeEach(() => rememberTrackedLogs([]));

  it('follows the time of day when nothing was tracked', () => {
    expect(defaultMealType(NOW)).toBe('dinner');
  });

  it('keeps the meal of something tracked within the last 20 minutes', () => {
    rememberTrackedLogs([{ type: 'lunch', createdAt: minutesAgo(20) }]);

    expect(defaultMealType(NOW)).toBe('lunch');
    expect(defaultTrackedMealType(NOW)).toBe('lunch');
  });

  it('goes back to the time of day after 20 minutes', () => {
    rememberTrackedLogs([{ type: 'lunch', createdAt: minutesAgo(21) }]);

    expect(defaultMealType(NOW)).toBe('dinner');
  });

  it('uses the newest log', () => {
    rememberTrackedLogs([
      { type: 'snack', createdAt: minutesAgo(2) },
      { type: 'lunch', createdAt: minutesAgo(10) },
    ]);

    expect(defaultMealType(NOW)).toBe('snack');
  });

  it('takes no hint from one write that spans several meals, such as a copied day', () => {
    rememberTrackedLogs([
      { type: 'breakfast', createdAt: minutesAgo(1) },
      { type: 'lunch', createdAt: minutesAgo(1) },
    ]);

    expect(defaultMealType(NOW)).toBe('dinner');
  });

  it('keeps Other, except where an estimate cannot hold it', () => {
    rememberTrackedLogs([{ type: 'other', createdAt: minutesAgo(1) }]);

    expect(defaultMealType(NOW)).toBe('other');
    expect(defaultTrackedMealType(NOW)).toBe('dinner');
  });
});
