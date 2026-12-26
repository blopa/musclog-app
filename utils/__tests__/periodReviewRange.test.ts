import { periodReviewLimits, periodReviewStart } from '@/utils/periodReviewRange';
import { providerPolicyFor } from '@/utils/providerPolicy';

describe('periodReviewLimits', () => {
  it.each(['apple', 'gguf'] as const)('gives an on-device %s model the small limits', (engine) => {
    const policy = providerPolicyFor({ provider: 'on-device', engine });

    expect(periodReviewLimits(policy)).toEqual({ maxDays: 7, maxWorkouts: 4 });
  });

  it.each(['openai', 'gemini', 'claude', 'local', 'gateway', 'hosted'] as const)(
    'gives %s the full limits',
    (provider) => {
      expect(periodReviewLimits(providerPolicyFor({ provider }))).toEqual({
        maxDays: 90,
        maxWorkouts: 30,
      });
    }
  );
});

describe('periodReviewStart', () => {
  it('keeps a start that is already inside the window', () => {
    expect(periodReviewStart('2026-04-06', '2026-04-10', 7)).toBe('2026-04-06');
  });

  it('moves a start older than the window to the first day of it', () => {
    expect(periodReviewStart('2026-03-01', '2026-04-10', 7)).toBe('2026-04-04');
  });

  it('counts the window in calendar days, the end day included', () => {
    expect(periodReviewStart('2025-01-01', '2026-04-10', 90)).toBe('2026-01-11');
  });

  it('keeps a start equal to the first day of the window', () => {
    expect(periodReviewStart('2026-04-04', '2026-04-10', 7)).toBe('2026-04-04');
  });
});
