/** A deliberate pull, or a short but decisive downward flick. */
export function shouldDismissBottomSheet(translationY: number, velocityY: number) {
  'worklet';

  return translationY >= 80 || (translationY >= 24 && velocityY >= 700);
}
