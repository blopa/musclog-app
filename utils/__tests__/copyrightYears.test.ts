import { copyrightYears, MUSCLOG_FIRST_YEAR } from '@/utils/copyrightYears';

describe('copyrightYears', () => {
  it('starts in 2024', () => {
    expect(MUSCLOG_FIRST_YEAR).toBe(2024);
  });

  it('spans from the first year to the current one', () => {
    expect(copyrightYears(2026)).toBe('2024–2026');
  });

  it('shows the first year alone when the current year is not later', () => {
    expect(copyrightYears(2024)).toBe('2024');
    expect(copyrightYears(2023)).toBe('2024');
  });
});
