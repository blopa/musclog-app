export const CRAMPED_EFFECTIVE_WIDTH = 300;

export function isCrampedLayout(windowWidth: number, fontScale: number): boolean {
  return windowWidth / Math.max(1, fontScale) < CRAMPED_EFFECTIVE_WIDTH;
}
