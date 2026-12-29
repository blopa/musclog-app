import { type CutGoal, resolveCutWindows } from '@/utils/trainingBalance/cutWindows';

const DAY = 24 * 60 * 60 * 1000;
const NOW = new Date(2026, 9, 28, 20).getTime();

const goal = (
  eatingPhase: CutGoal['eatingPhase'],
  daysBack: number,
  endedDaysBack: number | null = null
): CutGoal => ({
  eatingPhase,
  createdAt: NOW - daysBack * DAY,
  effectiveUntil: endedDaysBack === null ? null : NOW - endedDaysBack * DAY,
});

const openFrom = (from: number) => ({ from, until: NOW + 1 });

describe('resolveCutWindows', () => {
  it('closes a past cut where the open maintain goal took over', () => {
    const goals = [goal('maintain', 10), goal('cut', 60, 10)];

    expect(resolveCutWindows(goals, null, NOW)).toEqual([
      { from: NOW - 60 * DAY, until: NOW - 10 * DAY },
    ]);
  });

  it('keeps an open cut running past now', () => {
    const [window] = resolveCutWindows([goal('cut', 20)], null, NOW);

    expect(window).toEqual(openFrom(NOW - 20 * DAY));
    expect(NOW).toBeGreaterThanOrEqual(window.from);
    expect(NOW).toBeLessThan(window.until);
  });

  it('gives one window per cut', () => {
    const goals = [goal('cut', 10), goal('bulk', 40, 10), goal('cut', 90, 40)];

    expect(resolveCutWindows(goals, null, NOW)).toEqual([
      openFrom(NOW - 10 * DAY),
      { from: NOW - 90 * DAY, until: NOW - 40 * DAY },
    ]);
  });

  it('trusts goals without a cut over a profile that wants to lose', () => {
    const goals = [goal('maintain', 10), goal('bulk', 60, 10)];
    const profile = { weightGoal: 'lose', fitnessGoal: 'weight_loss' } as const;

    expect(resolveCutWindows(goals, profile, NOW)).toEqual([]);
  });

  it.each([{ weightGoal: 'lose' }, { fitnessGoal: 'weight_loss' }] as const)(
    'falls back to the profile %o when there are no goals',
    (profile) => {
      expect(resolveCutWindows([], profile, NOW)).toEqual([openFrom(0)]);
    }
  );

  it.each([{ weightGoal: 'maintain', fitnessGoal: 'hypertrophy' } as const, {}, null])(
    'gives no window for the profile %o and no goals',
    (profile) => {
      expect(resolveCutWindows([], profile, NOW)).toEqual([]);
    }
  );
});
