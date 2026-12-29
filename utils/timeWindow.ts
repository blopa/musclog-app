/** A half-open span of time in epoch milliseconds: `from` is inside it, `until` is not. */
export type TimeWindow = { from: number; until: number };

export function isInTimeWindow(window: TimeWindow, at: number): boolean {
  return at >= window.from && at < window.until;
}

export function isInAnyTimeWindow(windows: readonly TimeWindow[], at: number): boolean {
  return windows.some((window) => isInTimeWindow(window, at));
}
