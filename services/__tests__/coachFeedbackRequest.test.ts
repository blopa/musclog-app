import { WorkoutService } from '@/database/services/WorkoutService';
import { coachFeedbackRequestText } from '@/services/coachFeedbackRequest';
import type { CoachFeedbackJob } from '@/services/coachReplyStream';
import type { CoachAIConfig } from '@/utils/coachAI';

jest.mock('@/lang/lang', () => ({
  __esModule: true,
  default: {
    resolvedLanguage: 'en-US',
    language: 'en-US',
    t: (key: string, options?: Record<string, unknown>) =>
      options ? `${key} ${JSON.stringify(options)}` : key,
  },
}));
jest.mock('@/database/services/WorkoutService', () => ({
  WorkoutService: { getWorkoutWithDetails: jest.fn() },
}));

const cloud = { provider: 'openai', model: 'm', apiKey: 'k' } as CoachAIConfig;
const onDevice = {
  provider: 'on-device',
  engine: 'gguf',
  vision: false,
} as unknown as CoachAIConfig;

const job = (overrides: Record<string, unknown>) =>
  ({ aiConfig: cloud, context: 'general', ...overrides }) as unknown as CoachFeedbackJob;

describe('coachFeedbackRequestText', () => {
  it('asks about a meal on its day, naming the meal', async () => {
    const text = await coachFeedbackRequestText(
      job({
        kind: 'mealCritique',
        date: '2026-12-12',
        mealLabel: 'Lunch',
        mealType: 'lunch',
        foods: [],
        totals: {},
      })
    );

    expect(text).toBe(`coach.feedback.request.meal {"date":"Dec 12, 2026","meal":"Lunch"}`);
  });

  it('asks about a whole day', async () => {
    const text = await coachFeedbackRequestText(job({ kind: 'dayCritique', date: '2026-12-12' }));

    expect(text).toBe(`coach.feedback.request.day {"date":"Dec 12, 2026"}`);
  });

  it('appends the remarks after a blank line, trimmed', async () => {
    const text = await coachFeedbackRequestText(
      job({ kind: 'dayCritique', date: '2026-12-12', userRemarks: '  Long shift  ' })
    );

    expect(text).toBe(`coach.feedback.request.day {"date":"Dec 12, 2026"}\n\nLong shift`);
  });

  it('ignores remarks that are only whitespace', async () => {
    const text = await coachFeedbackRequestText(
      job({
        kind: 'mealCritique',
        date: '2026-12-12',
        mealLabel: 'Lunch',
        mealType: 'lunch',
        foods: [],
        totals: {},
        userRemarks: '   ',
      })
    );

    expect(text).not.toContain('\n');
  });

  it('asks about a workout by its day and name', async () => {
    jest.mocked(WorkoutService.getWorkoutWithDetails).mockResolvedValue({
      workoutLog: { startedAt: new Date(2026, 11, 12, 9).getTime(), workoutName: 'Push A' },
    } as never);

    const text = await coachFeedbackRequestText(
      job({ kind: 'workoutFeedback', workoutLogId: 'log-1' })
    );

    expect(WorkoutService.getWorkoutWithDetails).toHaveBeenCalledWith('log-1');
    expect(text).toBe(`coach.feedback.request.workout {"date":"Dec 12, 2026","name":"Push A"}`);
  });

  it('asks about training and eating together when both areas are on', async () => {
    const text = await coachFeedbackRequestText(
      job({
        kind: 'periodReview',
        startDate: '2026-12-01',
        endDate: '2026-12-10',
        areas: { training: true, nutrition: true },
      })
    );

    expect(text).toBe(`coach.feedback.request.period {"start":"Dec 1, 2026","end":"Dec 10, 2026"}`);
  });

  it('asks about training alone', async () => {
    const text = await coachFeedbackRequestText(
      job({
        kind: 'periodReview',
        startDate: '2026-12-01',
        endDate: '2026-12-10',
        areas: { training: true, nutrition: false },
      })
    );

    expect(text).toBe(
      `coach.feedback.request.training {"start":"Dec 1, 2026","end":"Dec 10, 2026"}`
    );
  });

  it('asks about eating alone', async () => {
    const text = await coachFeedbackRequestText(
      job({
        kind: 'periodReview',
        startDate: '2026-12-01',
        endDate: '2026-12-10',
        areas: { training: false, nutrition: true },
      })
    );

    expect(text).toBe(
      `coach.feedback.request.nutrition {"start":"Dec 1, 2026","end":"Dec 10, 2026"}`
    );
  });

  it('starts a review longer than 90 days at the 90th day back from its end', async () => {
    const text = await coachFeedbackRequestText(
      job({
        kind: 'periodReview',
        startDate: '2026-01-01',
        endDate: '2026-12-26',
        areas: { training: true, nutrition: true },
      })
    );

    expect(text).toBe(
      `coach.feedback.request.period {"start":"Sep 28, 2026","end":"Dec 26, 2026"}`
    );
  });

  it('starts an on-device review at the seventh day back from its end', async () => {
    const text = await coachFeedbackRequestText(
      job({
        kind: 'periodReview',
        aiConfig: onDevice,
        startDate: '2026-03-01',
        endDate: '2026-04-10',
        areas: { training: true, nutrition: false },
      })
    );

    expect(text).toBe(
      `coach.feedback.request.training {"start":"Apr 4, 2026","end":"Apr 10, 2026"}`
    );
  });
});
