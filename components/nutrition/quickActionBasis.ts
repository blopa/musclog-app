export const QUICK_ACTION_MIN_WIDTH = 160;

export function quickActionBasis(fontScale: number): number {
  return Math.round(QUICK_ACTION_MIN_WIDTH * Math.max(1, fontScale));
}
