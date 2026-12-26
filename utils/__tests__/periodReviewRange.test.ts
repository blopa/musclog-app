import { clampReviewStart, periodReviewLimits } from '@/utils/periodReviewRange';

describe('periodReviewLimits', () => {
  it('gives an on-device model the small limits', () => {
    expect(periodReviewLimits('on-device')).toEqual({ maxDays: 7, maxWorkouts: 4 });
  });

  it.each([['openai'], ['gemini'], ['claude'], ['local'], ['gateway'], [undefined]] as const)(
    'gives %s the full limits',
    (provider) => {
      expect(periodReviewLimits(provider)).toEqual({ maxDays: 90, maxWorkouts: 30 });
    }
  );
});

describe('clampReviewStart', () => {
  it('keeps a start that is already inside the window', () => {
    expect(clampReviewStart('2026-04-06', '2026-04-10', 7)).toBe('2026-04-06');
  });

  it('moves a start older than the window to the first day of it', () => {
    expect(clampReviewStart('2026-03-01', '2026-04-10', 7)).toBe('2026-04-04');
  });

  it('counts the window in calendar days, the end day included', () => {
    expect(clampReviewStart('2025-01-01', '2026-04-10', 90)).toBe('2026-01-11');
  });

  it('keeps a start equal to the first day of the window', () => {
    expect(clampReviewStart('2026-04-04', '2026-04-10', 7)).toBe('2026-04-04');
  });
});
