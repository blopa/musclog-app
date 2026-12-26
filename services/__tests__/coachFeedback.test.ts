import { WorkoutService } from '@/database/services/WorkoutService';
import { type CoachFeedbackRequest, describeCoachFeedback } from '@/services/coachFeedback';
import { getPeriodReview } from '@/utils/coachFeatures';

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
  WorkoutService: { getWorkoutLog: jest.fn() },
}));
jest.mock('@/utils/coachFeatures', () => ({ getPeriodReview: jest.fn() }));

const ask = (request: CoachFeedbackRequest) => describeCoachFeedback(request).question();

describe('coach feedback question', () => {
  it('asks about a meal on its day, naming the meal', async () => {
    const text = await ask({
      kind: 'diaryCritique',
      date: '2026-12-12',
      meal: { mealType: 'lunch', label: 'Lunch' },
    });

    expect(text).toBe(`coach.feedback.request.meal {"date":"Dec 12, 2026","meal":"Lunch"}`);
  });

  it('asks about a whole day', async () => {
    const text = await ask({ kind: 'diaryCritique', date: '2026-12-12' });

    expect(text).toBe(`coach.feedback.request.day {"date":"Dec 12, 2026"}`);
  });

  it('appends the remarks after a blank line, trimmed', async () => {
    const text = await ask({
      kind: 'diaryCritique',
      date: '2026-12-12',
      userRemarks: '  Long shift  ',
    });

    expect(text).toBe(`coach.feedback.request.day {"date":"Dec 12, 2026"}\n\nLong shift`);
  });

  it('ignores remarks that are only whitespace', async () => {
    const text = await ask({
      kind: 'diaryCritique',
      date: '2026-12-12',
      meal: { mealType: 'lunch', label: 'Lunch' },
      userRemarks: '   ',
    });

    expect(text).not.toContain('\n');
  });

  it('asks about a workout by its day and name', async () => {
    jest.mocked(WorkoutService.getWorkoutLog).mockResolvedValue({
      startedAt: new Date(2026, 11, 12, 9).getTime(),
      workoutName: 'Push A',
    } as never);

    const text = await ask({ kind: 'workoutFeedback', workoutLogId: 'log-1' });

    expect(WorkoutService.getWorkoutLog).toHaveBeenCalledWith('log-1');
    expect(text).toBe(`coach.feedback.request.workout {"date":"Dec 12, 2026","name":"Push A"}`);
  });

  it('asks about training and eating together when both areas are on', async () => {
    const text = await ask({
      kind: 'periodReview',
      startDate: '2026-12-01',
      endDate: '2026-12-10',
      areas: { training: true, nutrition: true },
    });

    expect(text).toBe(`coach.feedback.request.period {"start":"Dec 1, 2026","end":"Dec 10, 2026"}`);
  });

  it('asks about training alone', async () => {
    const text = await ask({
      kind: 'periodReview',
      startDate: '2026-12-01',
      endDate: '2026-12-10',
      areas: { training: true, nutrition: false },
    });

    expect(text).toBe(
      `coach.feedback.request.training {"start":"Dec 1, 2026","end":"Dec 10, 2026"}`
    );
  });

  it('asks about eating alone', async () => {
    const text = await ask({
      kind: 'periodReview',
      startDate: '2026-12-01',
      endDate: '2026-12-10',
      areas: { training: false, nutrition: true },
    });

    expect(text).toBe(
      `coach.feedback.request.nutrition {"start":"Dec 1, 2026","end":"Dec 10, 2026"}`
    );
  });

  it('names the period the person chose, however long', async () => {
    const text = await ask({
      kind: 'periodReview',
      startDate: '2026-01-01',
      endDate: '2026-12-26',
      areas: { training: true, nutrition: true },
    });

    expect(text).toBe(`coach.feedback.request.period {"start":"Jan 1, 2026","end":"Dec 26, 2026"}`);
  });
});

describe('coach feedback answer', () => {
  const request: CoachFeedbackRequest = {
    kind: 'periodReview',
    startDate: '2026-12-01',
    endDate: '2026-12-10',
    areas: { training: true, nutrition: false },
  };
  const answer = () => describeCoachFeedback(request).answer({} as never, {} as never);

  it('reports what the review says it read, after the profile', async () => {
    jest.mocked(getPeriodReview).mockResolvedValue({
      text: 'Solid week',
      sources: [{ kind: 'workoutDays', from: '2026-12-04', to: '2026-12-10' }],
    });

    await expect(answer()).resolves.toEqual({
      text: 'Solid week',
      sources: [{ kind: 'profile' }, { kind: 'workoutDays', from: '2026-12-04', to: '2026-12-10' }],
    });
  });

  it('has no answer when the review fails', async () => {
    jest.mocked(getPeriodReview).mockResolvedValue(null);

    await expect(answer()).resolves.toMatchObject({ text: null });
  });
});
