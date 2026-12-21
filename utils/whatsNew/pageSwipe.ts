export const MIN_PAGE_SWIPE_DISTANCE = 40;

export function pageAfterSwipe(
  current: number,
  pageCount: number,
  translationX: number,
  translationY: number
): number {
  const horizontal = Math.abs(translationX);

  if (horizontal < MIN_PAGE_SWIPE_DISTANCE || horizontal <= Math.abs(translationY)) {
    return current;
  }

  const target = current + (translationX < 0 ? 1 : -1);

  return Math.min(Math.max(target, 0), pageCount - 1);
}
