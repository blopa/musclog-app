import { SettingsService } from '@/database/services/SettingsService';
import { NutritionGoalService } from '@/database/services/NutritionGoalService';
import { WeeklyReviewService } from '@/database/services/WeeklyReviewService';
import { readTrainingWeek } from '@/services/coachSnapshot';
import { retrieveReviewState } from '@/services/coachContext/reviewState';
import { DEFAULT_COMEBACK_STATE, type ComebackState } from '@/utils/comeback/comebackState';
import type { RetrieveRequest } from '@/utils/coachContext/types';
import { localDayStartMs } from '@/utils/calendarDate';
import { weeklyReviewPeriod } from '@/utils/weeklyReviewPeriod';

jest.mock('@/constants/settingDefinitions', () => ({
  SETTINGS: {
    reviewWeekday: { type: 'review_weekday' },
    comebackState: { type: 'comeback_state' },
  },
}));

jest.mock('@/database/services/SettingsService', () => ({
  SettingsService: { get: jest.fn(), getIntuitiveEatingMode: jest.fn() },
}));

jest.mock('@/database/services/NutritionGoalService', () => ({
  NutritionGoalService: { getCurrent: jest.fn() },
}));

jest.mock('@/database/services/WeeklyReviewService', () => ({
  WeeklyReviewService: { weekActivity: jest.fn(), history: jest.fn() },
}));

jest.mock('@/services/coachSnapshot', () => ({
  attempt: async (_label: string, read: () => Promise<unknown>, fallback: unknown) => {
    try {
      return await read();
    } catch {
      return fallback;
    }
  },
  readTrainingWeek: jest.fn(),
}));

const NOW = new Date(2026, 11, 3, 12, 0, 0);
const PERIOD = weeklyReviewPeriod(NOW, 1);
const EMPTY_ACTIVITY = {
  workouts: 0,
  foodLogs: 0,
  weighIns: 0,
  everWorkout: false,
  everFood: false,
};
const ACTIVE_WEEK = { workouts: 2, foodLogs: 5, weighIns: 1, everWorkout: true, everFood: true };

const get = SettingsService.get as jest.Mock;
const getIntuitiveEatingMode = SettingsService.getIntuitiveEatingMode as jest.Mock;
const getCurrent = NutritionGoalService.getCurrent as jest.Mock;
const weekActivity = WeeklyReviewService.weekActivity as jest.Mock;
const history = WeeklyReviewService.history as jest.Mock;
const readTrainingWeekMock = readTrainingWeek as jest.Mock;

function request(): RetrieveRequest {
  return {
    message: 'where am I in my comeback',
    language: 'en-US',
    now: NOW,
    units: 'metric',
    date: null,
    exercise: null,
    embedding: null,
    leavesDevice: false,
  };
}

function comeback(overrides: Partial<ComebackState>): ComebackState {
  return { ...DEFAULT_COMEBACK_STATE, ...overrides };
}

function settingsFrom(comebackState: ComebackState, weekday = 1) {
  get.mockImplementation(async (definition: { type: string }) =>
    definition.type === 'review_weekday' ? weekday : comebackState
  );
}

beforeEach(() => {
  jest.clearAllMocks();
  readTrainingWeekMock.mockResolvedValue(null);
  settingsFrom(DEFAULT_COMEBACK_STATE);
  getIntuitiveEatingMode.mockResolvedValue(false);
  getCurrent.mockResolvedValue(null);
  weekActivity.mockResolvedValue(EMPTY_ACTIVITY);
  history.mockResolvedValue([]);
});

describe('retrieveReviewState', () => {
  it('returns null when no decision, review or comeback is active', async () => {
    expect(await retrieveReviewState(request())).toBeNull();
  });

  it('reports a waiting review when the week had activity and is not reviewed', async () => {
    weekActivity.mockResolvedValue(ACTIVE_WEEK);
    getCurrent.mockResolvedValue({ id: 'goal-1' });

    const result = await retrieveReviewState(request());

    expect(weekActivity).toHaveBeenCalledWith(PERIOD.start, PERIOD.end);
    expect(result?.label).toBe('review_state');
    expect(result?.short).toContain('a review of a past week is waiting for them');
  });

  it('does not report a review that is already done', async () => {
    weekActivity.mockResolvedValue(ACTIVE_WEEK);
    getIntuitiveEatingMode.mockResolvedValue(true);
    history.mockResolvedValue([
      {
        periodEnd: PERIOD.end,
        trainingReviewedAt: 1,
        nutritionGoalId: null,
        nutritionReviewedAt: null,
      },
    ]);

    expect(await retrieveReviewState(request())).toBeNull();
  });

  it('does not report a week with no activity', async () => {
    getCurrent.mockResolvedValue({ id: 'goal-1' });

    expect(await retrieveReviewState(request())).toBeNull();
  });

  it('treats a training-only review as still waiting on nutrition', async () => {
    weekActivity.mockResolvedValue(ACTIVE_WEEK);
    getCurrent.mockResolvedValue({ id: 'goal-1' });
    history.mockResolvedValue([
      {
        periodEnd: PERIOD.end,
        trainingReviewedAt: 1,
        nutritionGoalId: 'goal-1',
        nutritionReviewedAt: null,
      },
    ]);

    const result = await retrieveReviewState(request());

    expect(result?.short).toContain('waiting');
  });

  it('reports a repeat decision from the training week', async () => {
    readTrainingWeekMock.mockResolvedValue({ decision: 'repeat', untilDay: '2026-12-07' });

    const result = await retrieveReviewState(request());

    expect(result?.short).toContain("repeat last week's targets");
  });

  it('reports the comeback week with ramp targets only in the long form', async () => {
    const startedAt = localDayStartMs(NOW) - 7 * 24 * 60 * 60 * 1000;
    settingsFrom(comeback({ status: 'active', startedAt, answers: { breakLength: '1to3m' } }));

    const result = await retrieveReviewState(request());

    expect(result?.short).toContain('- Comeback: week 2 of 4 of their return-to-training ramp.');
    expect(result?.short).not.toContain('Comeback targets');
    expect(result?.long).toContain(
      '- Comeback targets this week: loads about 90% of their pre-break load, target 3 reps in reserve, at most 2 working sets per exercise.'
    );
  });

  it('reports a finished ramp', async () => {
    const startedAt = localDayStartMs(NOW) - 30 * 24 * 60 * 60 * 1000;
    settingsFrom(comeback({ status: 'active', startedAt }));

    const result = await retrieveReviewState(request());

    expect(result?.short).toContain('the 4-week ramp is finished');
  });

  it('reports nothing for an ended comeback', async () => {
    const startedAt = localDayStartMs(NOW) - 7 * 24 * 60 * 60 * 1000;
    settingsFrom(comeback({ status: 'ended', startedAt, endedAt: localDayStartMs(NOW) }));

    expect(await retrieveReviewState(request())).toBeNull();
  });

  it('drops only the failing source', async () => {
    readTrainingWeekMock.mockRejectedValue(new Error('boom'));
    weekActivity.mockRejectedValue(new Error('boom'));
    const startedAt = localDayStartMs(NOW) - 7 * 24 * 60 * 60 * 1000;
    settingsFrom(comeback({ status: 'active', startedAt, answers: { breakLength: '1to3m' } }));

    const result = await retrieveReviewState(request());

    expect(result?.short).toContain('Comeback: week 2 of 4');
    expect(result?.short).not.toContain('waiting');
  });
});
