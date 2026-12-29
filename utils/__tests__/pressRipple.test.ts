import {
  PRESS_RIPPLE_DELAY_MS,
  pressDelayProps,
  pressRippleProps,
} from 'platework/src/utils/pressRipple';

describe('pressRippleProps', () => {
  it('returns the Material ripple on Android with the given colour', () => {
    expect(pressRippleProps({ os: 'android', color: '#112233' })).toEqual({
      android_ripple: { color: '#112233', borderless: false, foreground: true },
      unstable_pressDelay: PRESS_RIPPLE_DELAY_MS,
    });
  });

  it('keeps the press delay equal to the exported constant on Android', () => {
    const props = pressRippleProps({ os: 'android', color: '#000000' });

    expect(props.unstable_pressDelay).toBe(PRESS_RIPPLE_DELAY_MS);
    expect(props.android_ripple?.borderless).toBe(false);
    expect(props.android_ripple?.foreground).toBe(true);
  });

  it('leaves out the press delay when the control starts an animation on press-in', () => {
    const props = pressRippleProps({ os: 'android', color: '#112233', delayed: false });

    expect(props).toEqual({
      android_ripple: { color: '#112233', borderless: false, foreground: true },
    });
    expect('unstable_pressDelay' in props).toBe(false);
  });

  it.each(['ios', 'web'])('returns no ripple on %s', (os) => {
    expect(pressRippleProps({ os, color: '#112233' })).toEqual({});
  });

  it('returns the same shared object for non-Android calls', () => {
    const first = pressRippleProps({ os: 'ios', color: '#112233' });
    const second = pressRippleProps({ os: 'web', color: '#445566' });

    expect(second).toBe(first);
  });
});

describe('pressDelayProps', () => {
  it('delays the press on Android, so a scroll does not flash the control', () => {
    expect(pressDelayProps('android')).toEqual({ unstable_pressDelay: PRESS_RIPPLE_DELAY_MS });
  });

  it.each(['ios', 'web'])('adds nothing on %s', (os) => {
    expect(pressDelayProps(os)).toEqual({});
  });
});
