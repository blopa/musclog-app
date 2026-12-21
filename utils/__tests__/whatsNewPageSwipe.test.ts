import { MIN_PAGE_SWIPE_DISTANCE, pageAfterSwipe } from '@/utils/whatsNew/pageSwipe';

describe('pageAfterSwipe', () => {
  test('a swipe left goes to the next page and a swipe right to the previous one', () => {
    expect(pageAfterSwipe(1, 4, -120, 4)).toBe(2);
    expect(pageAfterSwipe(2, 4, 120, -4)).toBe(1);
  });

  test('stays on the first and last pages instead of wrapping', () => {
    expect(pageAfterSwipe(0, 4, 120, 0)).toBe(0);
    expect(pageAfterSwipe(3, 4, -120, 0)).toBe(3);
  });

  test('ignores a drag shorter than the minimum distance', () => {
    expect(pageAfterSwipe(1, 4, -(MIN_PAGE_SWIPE_DISTANCE - 1), 0)).toBe(1);
    expect(pageAfterSwipe(1, 4, MIN_PAGE_SWIPE_DISTANCE - 1, 0)).toBe(1);
    expect(pageAfterSwipe(1, 4, -MIN_PAGE_SWIPE_DISTANCE, 0)).toBe(2);
  });

  test('ignores a drag that is mostly vertical', () => {
    expect(pageAfterSwipe(1, 4, -60, 90)).toBe(1);
    expect(pageAfterSwipe(1, 4, 60, -60)).toBe(1);
    expect(pageAfterSwipe(1, 4, 61, -60)).toBe(0);
  });

  test('a single page has nowhere to go', () => {
    expect(pageAfterSwipe(0, 1, -200, 0)).toBe(0);
    expect(pageAfterSwipe(0, 1, 200, 0)).toBe(0);
  });
});
