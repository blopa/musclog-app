import { scheduleIdle } from '@/utils/scheduleIdle';

type IdleGlobals = {
  requestIdleCallback?: unknown;
  cancelIdleCallback?: unknown;
};

const globals = globalThis as unknown as IdleGlobals;

describe('scheduleIdle', () => {
  const originalRequest = globals.requestIdleCallback;
  const originalCancel = globals.cancelIdleCallback;

  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
    globals.requestIdleCallback = originalRequest;
    globals.cancelIdleCallback = originalCancel;
  });

  it('uses requestIdleCallback when present and cancels through cancelIdleCallback', () => {
    const requestIdleCallback = jest.fn(() => 42);
    const cancelIdleCallback = jest.fn();
    globals.requestIdleCallback = requestIdleCallback;
    globals.cancelIdleCallback = cancelIdleCallback;
    const callback = jest.fn();

    const cancel = scheduleIdle(callback);

    expect(requestIdleCallback).toHaveBeenCalledWith(callback);
    cancel();
    expect(cancelIdleCallback).toHaveBeenCalledWith(42);
    jest.runAllTimers();
    expect(callback).not.toHaveBeenCalled();
  });

  it('falls back to setTimeout when requestIdleCallback is absent and cancel clears it', () => {
    delete globals.requestIdleCallback;
    delete globals.cancelIdleCallback;
    const callback = jest.fn();

    scheduleIdle(callback);
    expect(callback).not.toHaveBeenCalled();
    jest.runOnlyPendingTimers();
    expect(callback).toHaveBeenCalledTimes(1);

    const second = jest.fn();
    const cancel = scheduleIdle(second);
    cancel();
    jest.runAllTimers();
    expect(second).not.toHaveBeenCalled();
  });
});
