import { freshStartSeasonDays, freshStartWindow } from '@/utils/freshStart/season';

const sameDay = (date: Date, y: number, m: number, d: number) =>
  date.getFullYear() === y && date.getMonth() === m && date.getDate() === d;

describe('freshStartSeasonDays', () => {
  it.each([
    [2025, 5],
    [2026, 4],
    [2027, 3],
    [2028, 8],
    [2029, 7],
    [2030, 6],
    [2031, 5],
    [2032, 3],
    [2033, 9],
  ])('season %i ends its offer on January %i', (seasonYear, day) => {
    const days = freshStartSeasonDays(seasonYear);

    expect(sameDay(days.offerLastDay, seasonYear + 1, 0, day)).toBe(true);
    expect(days.offerLastDay.getDay()).toBe(1);
  });

  it('starts on 26 December and joins 14 calendar days after the offer', () => {
    const days = freshStartSeasonDays(2026);

    expect(sameDay(days.start, 2026, 11, 26)).toBe(true);
    expect(sameDay(days.joinedLastDay, 2027, 0, 18)).toBe(true);
  });

  it('keeps calendar days across daylight saving changes', () => {
    for (let year = 2025; year <= 2033; year += 1) {
      const days = freshStartSeasonDays(year);

      expect(days.offerLastDay.getHours()).toBe(0);
      expect(days.joinedLastDay.getHours()).toBe(0);
      expect(days.joinedLastDay.getDay()).toBe(1);
    }
  });
});

describe('freshStartWindow', () => {
  it('is null on 25 December and outside December and January', () => {
    expect(freshStartWindow(new Date(2026, 11, 25))).toBeNull();
    expect(freshStartWindow(new Date(2026, 5, 10))).toBeNull();
    expect(freshStartWindow(new Date(2026, 1, 1))).toBeNull();
  });

  it('opens the offer on 26 December', () => {
    const window = freshStartWindow(new Date(2026, 11, 26));

    expect(window?.phase).toBe('offer');
    expect(window?.seasonYear).toBe(2026);
  });

  it('uses the previous year as the season in January', () => {
    expect(freshStartWindow(new Date(2027, 0, 2))?.seasonYear).toBe(2026);
  });

  it('keeps the offer through the Monday and joins only the day after', () => {
    expect(freshStartWindow(new Date(2027, 0, 4))?.phase).toBe('offer');
    expect(freshStartWindow(new Date(2027, 0, 5))?.phase).toBe('joinedOnly');
  });

  it('returns a window on the last joined day and null after it', () => {
    expect(freshStartWindow(new Date(2027, 0, 18))?.phase).toBe('joinedOnly');
    expect(freshStartWindow(new Date(2027, 0, 19))).toBeNull();
  });

  it('ignores the time of day', () => {
    expect(freshStartWindow(new Date(2027, 0, 4, 23, 59))?.phase).toBe('offer');
    expect(freshStartWindow(new Date(2027, 0, 18, 23, 59))).not.toBeNull();
    expect(freshStartWindow(new Date(2026, 11, 25, 23, 59))).toBeNull();
  });
});
