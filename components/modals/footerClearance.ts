export function footerClearance(footerHeight: number, minimum: number, gap: number): number {
  if (!Number.isFinite(footerHeight) || footerHeight <= 0) {
    return minimum;
  }

  return Math.max(minimum, footerHeight + gap);
}

export const BOTTOM_BUTTON_TOP_FADE = 24;

export const SCROLL_CUE_MAX_HEIGHT = 80;

export function scrollCueBottom(footerHeight: number): number {
  if (!Number.isFinite(footerHeight) || footerHeight <= 0) {
    return 0;
  }

  return Math.max(0, footerHeight - BOTTOM_BUTTON_TOP_FADE);
}
