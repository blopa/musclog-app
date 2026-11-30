const OVERFLOW_SLACK = 2;

export function hidesContentToTheRight(
  viewportWidth: number,
  contentWidth: number,
  offsetX: number
): boolean {
  return viewportWidth > 0 && contentWidth - offsetX - viewportWidth > OVERFLOW_SLACK;
}

export function hidesContentToTheLeft(offsetX: number): boolean {
  return offsetX > OVERFLOW_SLACK;
}
