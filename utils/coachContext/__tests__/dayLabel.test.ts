import { coachDayLabel } from '@/utils/coachContext/dayLabel';

describe('coachDayLabel', () => {
  it('writes the local day with its English weekday', () => {
    expect(coachDayLabel(new Date(2026, 11, 3, 23, 30))).toBe('2026-12-03 Thu');
    expect(coachDayLabel(new Date(2026, 0, 4))).toBe('2026-01-04 Sun');
  });
});
