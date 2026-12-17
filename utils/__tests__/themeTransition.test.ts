import { AccessibilityInfo } from 'react-native';

import {
  changeThemeAnimated,
  registerThemeTransitionHost,
  revealThemeTransition,
  THEME_TRANSITION_FALLBACK_MS,
  type ThemeTransitionHost,
} from '@/utils/themeTransition';

jest.mock('react-native', () => ({
  AccessibilityInfo: {
    isReduceMotionEnabled: jest.fn(),
  },
}));

const isReduceMotionEnabled = AccessibilityInfo.isReduceMotionEnabled as jest.Mock;

const originalRequestAnimationFrame = global.requestAnimationFrame;

describe('themeTransition', () => {
  let unregisters: Array<() => void>;

  beforeEach(() => {
    jest.useFakeTimers();
    global.requestAnimationFrame = (callback: FrameRequestCallback) =>
      setTimeout(() => callback(0), 0) as unknown as number;
    isReduceMotionEnabled.mockResolvedValue(false);
    unregisters = [];
  });

  afterEach(() => {
    unregisters.forEach((unregister) => unregister());
    jest.runOnlyPendingTimers();
    jest.useRealTimers();
    global.requestAnimationFrame = originalRequestAnimationFrame;
    jest.clearAllMocks();
  });

  function register(host: ThemeTransitionHost): ThemeTransitionHost {
    unregisters.push(registerThemeTransitionHost(host));
    return host;
  }

  function createHost(depth = 0) {
    return register({
      depth,
      capture: jest.fn().mockResolvedValue(undefined),
      reveal: jest.fn(),
    });
  }

  it('applies without capturing when reduce motion is on', async () => {
    isReduceMotionEnabled.mockResolvedValue(true);
    const host = createHost();
    const apply = jest.fn().mockResolvedValue(undefined);

    await changeThemeAnimated(apply);

    expect(apply).toHaveBeenCalledTimes(1);
    expect(host.capture).not.toHaveBeenCalled();
  });

  it('just applies when no host is registered', async () => {
    const apply = jest.fn().mockResolvedValue(undefined);

    await changeThemeAnimated(apply);

    expect(apply).toHaveBeenCalledTimes(1);
  });

  it('captures only the deepest host, the one on screen, and reveals them all', async () => {
    const modal = createHost(1);
    const root = createHost(0);

    await changeThemeAnimated(jest.fn().mockResolvedValue(undefined));

    expect(modal.capture).toHaveBeenCalledTimes(1);
    expect(root.capture).not.toHaveBeenCalled();

    jest.advanceTimersByTime(THEME_TRANSITION_FALLBACK_MS);

    expect(modal.reveal).toHaveBeenCalledTimes(1);
    expect(root.reveal).toHaveBeenCalledTimes(1);
  });

  it('captures the newest of the hosts at the same depth', async () => {
    const older = createHost(1);
    const newer = createHost(1);

    await changeThemeAnimated(jest.fn().mockResolvedValue(undefined));

    expect(newer.capture).toHaveBeenCalledTimes(1);
    expect(older.capture).not.toHaveBeenCalled();
  });

  it('captures before applying the change, and reveals after two frames', async () => {
    const order: string[] = [];
    const host = register({
      depth: 0,
      capture: jest.fn(async () => {
        order.push('capture');
      }),
      reveal: jest.fn(() => {
        order.push('reveal');
      }),
    });
    const apply = jest.fn(async () => {
      order.push('apply');
    });

    await changeThemeAnimated(apply);

    expect(order).toEqual(['capture', 'apply']);
    expect(host.reveal).not.toHaveBeenCalled();

    revealThemeTransition();
    expect(host.reveal).not.toHaveBeenCalled();

    await jest.advanceTimersByTimeAsync(10);

    expect(host.reveal).toHaveBeenCalledTimes(1);
    expect(order).toEqual(['capture', 'apply', 'reveal']);
  });

  it('rejects and reveals when apply fails', async () => {
    const host = createHost();
    const failure = new Error('apply failed');
    const apply = jest.fn().mockRejectedValue(failure);

    await expect(changeThemeAnimated(apply)).rejects.toBe(failure);

    expect(host.reveal).toHaveBeenCalledTimes(1);
  });

  it('reveals once through the fallback timer when nothing calls revealThemeTransition', async () => {
    const host = createHost();
    const apply = jest.fn().mockResolvedValue(undefined);

    await changeThemeAnimated(apply);
    expect(host.reveal).not.toHaveBeenCalled();

    jest.advanceTimersByTime(THEME_TRANSITION_FALLBACK_MS);

    expect(host.reveal).toHaveBeenCalledTimes(1);

    jest.advanceTimersByTime(THEME_TRANSITION_FALLBACK_MS * 2);

    expect(host.reveal).toHaveBeenCalledTimes(1);
  });

  it('cancels the first fallback when a second change starts before it fires', async () => {
    const host = createHost();
    const apply = jest.fn().mockResolvedValue(undefined);

    await changeThemeAnimated(apply);
    jest.advanceTimersByTime(THEME_TRANSITION_FALLBACK_MS - 100);

    await changeThemeAnimated(apply);

    jest.advanceTimersByTime(100);
    expect(host.reveal).not.toHaveBeenCalled();

    jest.advanceTimersByTime(THEME_TRANSITION_FALLBACK_MS);
    expect(host.reveal).toHaveBeenCalledTimes(1);
  });
});
