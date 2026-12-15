export const TRACKING_FOCUSES = ['both', 'workout', 'nutrition'] as const;

export type TrackingFocus = (typeof TRACKING_FOCUSES)[number];

export const DEFAULT_TRACKING_FOCUS: TrackingFocus = 'both';

export function parseTrackingFocus(
  raw: string | null | undefined,
  fallback: TrackingFocus = DEFAULT_TRACKING_FOCUS
): TrackingFocus {
  return TRACKING_FOCUSES.find((focus) => focus === raw) ?? fallback;
}

export function tracksWorkouts(focus: TrackingFocus): boolean {
  return focus !== 'nutrition';
}

export function tracksNutrition(focus: TrackingFocus): boolean {
  return focus !== 'workout';
}
