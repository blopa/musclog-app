jest.mock('@/utils/handleError', () => ({ handleError: jest.fn(async () => undefined) }));
import { SettingsService } from '@/database/services/SettingsService';
import {
  WeeklyReviewService,
  type WeeklyReviewStatus,
} from '@/database/services/WeeklyReviewService';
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
  SettingsService: { get: jest.fn() },
}));

jest.mock('@/database/services/WeeklyReviewService', () => ({
  WeeklyReviewService: { loadStatus: jest.fn() },
}));

jest.mock('@/services/coachSnapshot', () => ({
  readTrainingWeek: jest.fn(),
}));

const NOW = new Date(2026, 11, 3, 12, 0, 0);
const PERIOD = weeklyReviewPeriod(NOW, 1);
const WAITING: WeeklyReviewStatus = {
  ready: true,
  reviewed: false,
  next: PERIOD.next,
  start: PERIOD.start,
  end: PERIOD.end,
};
const DONE: WeeklyReviewStatus = { ...WAITING, ready: false, reviewed: true };
const NOTHING: WeeklyReviewStatus = { ...WAITING, ready: false, reviewed: false };

const get = SettingsService.get as jest.Mock;
const loadStatus = WeeklyReviewService.loadStatus as jest.Mock;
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

function metWeeks(count: number): ComebackState['adaptive'] {
  return {
    durationWeeks: 4,
    outcomes: Array.from({ length: count }, (_, index) => ({
      calendarWeek: index + 1,
      goal: 'workouts' as const,
      done: 2,
      target: 2,
    })),
  };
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
  loadStatus.mockResolvedValue(NOTHING);
});

describe('retrieveReviewState', () => {
  it('returns null when no decision, review or comeback is active', async () => {
    expect(await retrieveReviewState(request())).toBeNull();
  });

  it('reports a waiting review when the weekly status is ready', async () => {
    loadStatus.mockResolvedValue(WAITING);

    const result = await retrieveReviewState(request());

    expect(loadStatus).toHaveBeenCalledWith(NOW);
    expect(result?.short).toContain('a review of a past week is waiting for them');
  });

  it('does not report a review that is already done', async () => {
    loadStatus.mockResolvedValue(DONE);

    expect(await retrieveReviewState(request())).toBeNull();
  });

  it('does not report a week with no activity', async () => {
    expect(await retrieveReviewState(request())).toBeNull();
  });

  it('reports a repeat decision from the training week', async () => {
    readTrainingWeekMock.mockResolvedValue({ decision: 'repeat', untilDay: '2026-12-07' });

    const result = await retrieveReviewState(request());

    expect(result?.short).toContain("repeat last week's targets");
  });

  it('reports the comeback week with ramp targets only in the long form', async () => {
    const startedAt = localDayStartMs(NOW) - 7 * 24 * 60 * 60 * 1000;
    settingsFrom(
      comeback({
        status: 'active',
        startedAt,
        answers: { breakLength: '1to3m' },
        adaptive: metWeeks(1),
      })
    );

    const result = await retrieveReviewState(request());

    expect(get).toHaveBeenCalledWith({ type: 'comeback_state' });
    expect(result?.short).toContain('- Comeback: week 2 of 4 of their return-to-training ramp.');
    expect(result?.short).not.toContain('Comeback targets');
    expect(result?.long).toContain(
      '- Comeback targets this week: loads about 90% of their pre-break load, target 3 reps in reserve, at most 2 working sets per exercise.'
    );
  });

  it('reports a finished ramp', async () => {
    const startedAt = localDayStartMs(NOW) - 30 * 24 * 60 * 60 * 1000;
    settingsFrom(comeback({ status: 'active', startedAt, adaptive: metWeeks(4) }));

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
    loadStatus.mockRejectedValue(new Error('boom'));
    const startedAt = localDayStartMs(NOW) - 7 * 24 * 60 * 60 * 1000;
    settingsFrom(
      comeback({
        status: 'active',
        startedAt,
        answers: { breakLength: '1to3m' },
        adaptive: metWeeks(1),
      })
    );

    const result = await retrieveReviewState(request());

    expect(result?.short).toContain('Comeback: week 2 of 4');
    expect(result?.short).not.toContain('waiting');
  });
});
