import { ActivityHeatmapRepository } from '@/database/repositories/ActivityHeatmapRepository';
import { ExerciseGoalService } from '@/database/services/ExerciseGoalService';
import { loadNutritionDayStatuses } from '@/database/nutritionDayStatusRange';
import { loadCurrentWeeklyGoal, loadFreshStartDays } from '@/services/freshStartData';

jest.mock('@/database/repositories/ActivityHeatmapRepository', () => ({
  ActivityHeatmapRepository: { fetchDays: jest.fn() },
}));
jest.mock('@/database/nutritionDayStatusRange', () => ({ loadNutritionDayStatuses: jest.fn() }));
jest.mock('@/database/services/ExerciseGoalService', () => ({
  ExerciseGoalService: { getActiveConsistencyGoal: jest.fn() },
}));

describe('loadFreshStartDays', () => {
  it('unions logged and fasted days into sorted unique isos', async () => {
    (ActivityHeatmapRepository.fetchDays as jest.Mock).mockResolvedValue([
      { date: '2026-12-02', value: 1 },
      { date: '2026-11-30', value: 1 },
      { date: '2026-12-02', value: 1 },
    ]);
    (loadNutritionDayStatuses as jest.Mock).mockResolvedValue(
      new Map([
        [Date.UTC(2026, 11, 3), 'tracked'],
        [Date.UTC(2026, 11, 1), 'fasted'],
      ])
    );

    const result = await loadFreshStartDays(2026, new Date(2026, 11, 28));

    expect(result.workoutDayIsos).toEqual(['2026-11-30', '2026-12-02']);
    expect(result.foodDayIsos).toEqual(['2026-12-01', '2026-12-03']);
    const [, start, end] = (ActivityHeatmapRepository.fetchDays as jest.Mock).mock.calls[0];
    expect(start.getTime()).toBeLessThan(new Date(2026, 11, 1).getTime());
    expect(end.getTime()).toBe(new Date(2026, 11, 28).getTime());
  });
});

describe('loadCurrentWeeklyGoal', () => {
  it('reads the active consistency goal', async () => {
    (ExerciseGoalService.getActiveConsistencyGoal as jest.Mock).mockResolvedValue({
      targetSessionsPerWeek: 3,
    });
    await expect(loadCurrentWeeklyGoal()).resolves.toBe(3);
  });

  it('is null without a goal', async () => {
    (ExerciseGoalService.getActiveConsistencyGoal as jest.Mock).mockResolvedValue(null);
    await expect(loadCurrentWeeklyGoal()).resolves.toBeNull();
  });
});
