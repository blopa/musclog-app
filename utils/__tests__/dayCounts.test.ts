import { countDistinctDaysInRange } from '@/utils/dayCounts';

describe('countDistinctDaysInRange', () => {
  it('returns 0 for empty input', () => {
    expect(countDistinctDaysInRange([], '2026-01-01', '2026-01-07')).toBe(0);
  });

  it('counts a repeated day once', () => {
    expect(
      countDistinctDaysInRange(
        ['2026-01-02', '2026-01-02', '2026-01-03'],
        '2026-01-01',
        '2026-01-07'
      )
    ).toBe(2);
  });

  it('includes both bounds', () => {
    expect(countDistinctDaysInRange(['2026-01-01', '2026-01-07'], '2026-01-01', '2026-01-07')).toBe(
      2
    );
  });

  it('ignores days before the first and after the last', () => {
    expect(
      countDistinctDaysInRange(
        ['2025-12-31', '2026-01-02', '2026-01-08'],
        '2026-01-01',
        '2026-01-07'
      )
    ).toBe(1);
  });

  it('accepts a Set', () => {
    expect(
      countDistinctDaysInRange(new Set(['2026-01-02', '2026-01-04']), '2026-01-01', '2026-01-07')
    ).toBe(2);
  });

  it('counts a single-day range', () => {
    expect(countDistinctDaysInRange(['2026-03-10', '2026-03-11'], '2026-03-10', '2026-03-10')).toBe(
      1
    );
  });
});
