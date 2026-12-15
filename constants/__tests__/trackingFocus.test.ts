import {
  DEFAULT_TRACKING_FOCUS,
  parseTrackingFocus,
  TRACKING_FOCUSES,
  tracksNutrition,
  tracksWorkouts,
} from '@/constants/trackingFocus';

describe('parseTrackingFocus', () => {
  it.each(TRACKING_FOCUSES)('reads %s as itself', (focus) => {
    expect(parseTrackingFocus(focus)).toBe(focus);
    expect(parseTrackingFocus(focus, 'nutrition')).toBe(focus);
  });

  it.each([undefined, null, '', 'everything'])('falls back to the default for %p', (raw) => {
    expect(parseTrackingFocus(raw)).toBe(DEFAULT_TRACKING_FOCUS);
  });

  it('falls back to the focus it is given when the value is not one', () => {
    expect(parseTrackingFocus('everything', 'workout')).toBe('workout');
    expect(parseTrackingFocus(undefined, 'nutrition')).toBe('nutrition');
  });
});

describe('what a focus tracks', () => {
  it('splits both, workout and nutrition between the two halves', () => {
    expect(
      TRACKING_FOCUSES.map((focus) => [tracksWorkouts(focus), tracksNutrition(focus)])
    ).toEqual([
      [true, true],
      [true, false],
      [false, true],
    ]);
  });
});
