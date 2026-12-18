import { shouldDismissBottomSheet } from '@/components/bottomSheetSwipe';

describe('bottom sheet swipe threshold', () => {
  it.each([
    [80, 0],
    [120, -100],
    [24, 700],
    [48, 1000],
  ])('dismisses a deliberate downward pull or flick (%d px at %d px/s)', (distance, speed) => {
    expect(shouldDismissBottomSheet(distance, speed)).toBe(true);
  });

  it.each([
    [-100, 1000],
    [0, 1000],
    [23, 1000],
    [24, 699],
    [79, 0],
  ])('ignores upward movement, taps and short slow pulls (%d px at %d px/s)', (distance, speed) => {
    expect(shouldDismissBottomSheet(distance, speed)).toBe(false);
  });
});
