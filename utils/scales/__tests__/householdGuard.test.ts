import { nutritionRules } from '@/utils/rules/nutrition';
import { householdCheck, isPurgeDue } from '@/utils/scales/householdGuard';

const DAY = 86_400_000;
const rules = nutritionRules.scale;
const T0 = Date.UTC(2026, 0, 1);

describe('householdCheck', () => {
  it('returns null when there is no latest saved weight', () => {
    expect(householdCheck({ weightKg: 80, measuredAt: T0, latest: null }, rules)).toBeNull();
  });

  it('flags a same-day change just above the 3 kg floor at 70 kg', () => {
    const latest = { weightKg: 70, measuredAt: T0 };
    expect(householdCheck({ weightKg: 73.1, measuredAt: T0, latest }, rules)?.farFromLast).toBe(
      true
    );
  });

  it('does not flag a same-day change just under the 3 kg floor at 70 kg', () => {
    const latest = { weightKg: 70, measuredAt: T0 };
    expect(householdCheck({ weightKg: 72.9, measuredAt: T0, latest }, rules)?.farFromLast).toBe(
      false
    );
  });

  it('uses the 4% share for a heavier latest weight on the same day', () => {
    const latest = { weightKg: 120, measuredAt: T0 };
    expect(householdCheck({ weightKg: 124.5, measuredAt: T0, latest }, rules)).toEqual({
      farFromLast: false,
      deltaKg: 4.5,
      thresholdKg: 4.8,
    });
    expect(householdCheck({ weightKg: 125, measuredAt: T0, latest }, rules)).toEqual({
      farFromLast: true,
      deltaKg: 5,
      thresholdKg: 4.8,
    });
  });

  it('grows the threshold by 1 kg after two weeks', () => {
    const latest = { weightKg: 70, measuredAt: T0 };
    const now = householdCheck({ weightKg: 70, measuredAt: T0, latest }, rules);
    const later = householdCheck({ weightKg: 70, measuredAt: T0 + 14 * DAY, latest }, rules);
    expect(now?.thresholdKg).toBe(3);
    expect(later?.thresholdKg).toBe(4);
  });

  it('caps the threshold at the maximum delta after a long gap', () => {
    const latest = { weightKg: 70, measuredAt: T0 };
    const result = householdCheck({ weightKg: 85, measuredAt: T0 + 1000 * DAY, latest }, rules);
    expect(result).toEqual({ farFromLast: false, deltaKg: 15, thresholdKg: 15 });
    expect(
      householdCheck({ weightKg: 86, measuredAt: T0 + 1000 * DAY, latest }, rules)?.farFromLast
    ).toBe(true);
  });

  it('uses the absolute day distance when the reading is earlier than the latest', () => {
    const latest = { weightKg: 70, measuredAt: T0 + 14 * DAY };
    const result = householdCheck({ weightKg: 70, measuredAt: T0, latest }, rules);
    expect(result?.thresholdKg).toBe(4);
  });
});

describe('isPurgeDue', () => {
  const measuredAt = T0;
  const boundary = measuredAt + 7 * DAY;

  it('never purges a saved row', () => {
    expect(isPurgeDue({ status: 'saved', measuredAt }, boundary + 100 * DAY, rules)).toBe(false);
  });

  it.each(['pending', 'dismissed'] as const)(
    'does not purge a %s row one ms before the limit',
    (status) => {
      expect(isPurgeDue({ status, measuredAt }, boundary - 1, rules)).toBe(false);
    }
  );

  it.each(['pending', 'dismissed'] as const)('purges a %s row exactly at the limit', (status) => {
    expect(isPurgeDue({ status, measuredAt }, boundary, rules)).toBe(true);
  });
});
