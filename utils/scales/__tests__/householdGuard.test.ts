import { nutritionRules } from '@/utils/rules/nutrition';
import { householdCheck, isPurgeDue } from '@/utils/scales/householdGuard';

const DAY = 86_400_000;
const rules = nutritionRules.scale;
const T0 = Date.UTC(2026, 0, 1);

describe('householdCheck', () => {
  it('returns null when there is no latest saved weight', () => {
    expect(householdCheck({ weightKg: 80, measuredAt: T0, latest: null }, rules)).toBeNull();
  });

  it('returns null when the latest weight is older than the window', () => {
    const result = householdCheck(
      { weightKg: 91, measuredAt: T0 + 15 * DAY, latest: { weightKg: 82, measuredAt: T0 } },
      rules
    );
    expect(result).toBeNull();
  });

  it('checks a latest weight exactly at the window limit', () => {
    const result = householdCheck(
      { weightKg: 91, measuredAt: T0 + 14 * DAY, latest: { weightKg: 82, measuredAt: T0 } },
      rules
    );
    expect(result).not.toBeNull();
    expect(result?.farFromLast).toBe(true);
  });

  it('flags a 9.1 kg change within the window', () => {
    const result = householdCheck(
      { weightKg: 91.1, measuredAt: T0 + DAY, latest: { weightKg: 82, measuredAt: T0 } },
      rules
    );
    expect(result).toEqual({ farFromLast: true, deltaKg: 9.1, thresholdKg: 3.28 });
  });

  it('does not flag a change of exactly 3 kg at 82.3 kg', () => {
    const result = householdCheck(
      { weightKg: 85.3, measuredAt: T0, latest: { weightKg: 82.3, measuredAt: T0 } },
      rules
    );
    expect(result?.deltaKg).toBe(3);
    expect(result?.farFromLast).toBe(false);
  });

  it('does not flag the floating point 85.3 vs 82.3 case', () => {
    const result = householdCheck(
      { weightKg: 85.3, measuredAt: T0, latest: { weightKg: 82.3, measuredAt: T0 } },
      rules
    );
    expect(result?.farFromLast).toBe(false);
  });

  it('uses the percentage threshold for a heavier latest weight', () => {
    const latest = { weightKg: 120, measuredAt: T0 };
    const small = householdCheck({ weightKg: 124.5, measuredAt: T0, latest }, rules);
    expect(small).toEqual({ farFromLast: false, deltaKg: 4.5, thresholdKg: 4.8 });

    const large = householdCheck({ weightKg: 125, measuredAt: T0, latest }, rules);
    expect(large).toEqual({ farFromLast: true, deltaKg: 5, thresholdKg: 4.8 });
  });

  it('uses the absolute time difference when the reading is older than the latest', () => {
    const result = householdCheck(
      { weightKg: 91, measuredAt: T0, latest: { weightKg: 82, measuredAt: T0 + 14 * DAY } },
      rules
    );
    expect(result?.farFromLast).toBe(true);

    const outside = householdCheck(
      { weightKg: 91, measuredAt: T0, latest: { weightKg: 82, measuredAt: T0 + 15 * DAY } },
      rules
    );
    expect(outside).toBeNull();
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
