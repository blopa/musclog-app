type Orphan = { id: string; contentViews: number; depth: number };

const mockNative: {
  current: {
    findOrphan: jest.Mock<Promise<Orphan | null>, []>;
    dismissOrphan: jest.Mock<Promise<'dismissed' | 'gone' | 'blocked'>, [string]>;
  } | null;
} = { current: null };
const mockReport = jest.fn();
const mockHandleError = jest.fn();

jest.mock('@/modules/modal-orphan', () => ({
  get modalOrphanModule() {
    return mockNative.current;
  },
}));
jest.mock('@/utils/modalTelemetry', () => ({
  reportModalEvent: (...args: unknown[]) => mockReport(...args),
}));
jest.mock('@/utils/handleError', () => ({
  handleError: (...args: unknown[]) => mockHandleError(...args),
}));
jest.mock('@/utils/currentRoute', () => ({ getCurrentRoute: () => 'app/(tabs)/nutrition/food' }));

const orphan = (id: string): Orphan => ({ id, contentViews: 0, depth: 1 });

function load() {
  let guard: typeof import('../modalOrphanGuard') | undefined;
  let presented: typeof import('@/utils/presentedModals').presentedModals | undefined;
  jest.isolateModules(() => {
    guard = require('../modalOrphanGuard');
    presented = require('@/utils/presentedModals').presentedModals;
  });

  return { ...guard!, presentedModals: presented! };
}

function installNative(
  find: Array<Orphan | null>,
  dismissal: 'dismissed' | 'gone' | 'blocked' = 'dismissed'
) {
  const queue = [...find];
  const native = {
    findOrphan: jest.fn(async () => (queue.length > 0 ? queue.shift()! : null)),
    dismissOrphan: jest.fn(async () => dismissal),
  };
  mockNative.current = native;

  return native;
}

const run = (ms: number) => jest.advanceTimersByTimeAsync(ms);

describe('modalOrphanGuard', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    mockNative.current = null;
    mockReport.mockClear();
    mockHandleError.mockClear();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('does nothing where the native module does not exist', async () => {
    const { scheduleOrphanCheck, ORPHAN_SETTLE_MS } = load();

    scheduleOrphanCheck();
    await run(ORPHAN_SETTLE_MS * 5);

    expect(mockReport).not.toHaveBeenCalled();
    expect(mockHandleError).not.toHaveBeenCalled();
  });

  it('waits for the settle time before looking', async () => {
    const native = installNative([]);
    const { scheduleOrphanCheck, ORPHAN_SETTLE_MS } = load();

    scheduleOrphanCheck();
    await run(ORPHAN_SETTLE_MS - 1);
    expect(native.findOrphan).not.toHaveBeenCalled();

    await run(1);
    expect(native.findOrphan).toHaveBeenCalledTimes(1);
  });

  it('restarts the wait every time a check is scheduled again', async () => {
    const native = installNative([]);
    const { scheduleOrphanCheck, ORPHAN_SETTLE_MS } = load();

    scheduleOrphanCheck();
    await run(ORPHAN_SETTLE_MS - 500);
    scheduleOrphanCheck();
    await run(ORPHAN_SETTLE_MS - 500);
    expect(native.findOrphan).not.toHaveBeenCalled();

    await run(500);
    expect(native.findOrphan).toHaveBeenCalledTimes(1);
  });

  it('leaves everything alone when no orphan is found', async () => {
    const native = installNative([]);
    const { scheduleOrphanCheck, ORPHAN_SETTLE_MS, ORPHAN_CONFIRM_MS } = load();

    scheduleOrphanCheck();
    await run(ORPHAN_SETTLE_MS + ORPHAN_CONFIRM_MS * 5);

    expect(native.dismissOrphan).not.toHaveBeenCalled();
    expect(mockReport).not.toHaveBeenCalled();
  });

  it('dismisses an orphan seen twice, one confirm interval apart, and reports it', async () => {
    const native = installNative([orphan('a'), orphan('a')]);
    const { scheduleOrphanCheck, ORPHAN_SETTLE_MS, ORPHAN_CONFIRM_MS } = load();

    scheduleOrphanCheck();
    await run(ORPHAN_SETTLE_MS);
    expect(native.dismissOrphan).not.toHaveBeenCalled();

    await run(ORPHAN_CONFIRM_MS);

    expect(native.dismissOrphan).toHaveBeenCalledTimes(1);
    expect(native.dismissOrphan).toHaveBeenCalledWith('a');
    expect(mockReport).toHaveBeenCalledWith('ios-modal-orphaned', 'healed', {
      route: 'app/(tabs)/nutrition/food',
      contentViews: '0',
      depth: '1',
      round: '0',
    });
  });

  it('does not dismiss a controller that was there only once', async () => {
    const native = installNative([orphan('a'), null]);
    const { scheduleOrphanCheck, ORPHAN_SETTLE_MS, ORPHAN_CONFIRM_MS } = load();

    scheduleOrphanCheck();
    await run(ORPHAN_SETTLE_MS + ORPHAN_CONFIRM_MS);

    expect(native.findOrphan).toHaveBeenCalledTimes(2);
    expect(native.dismissOrphan).not.toHaveBeenCalled();
    expect(mockReport).not.toHaveBeenCalled();
  });

  it('does not dismiss when the second look finds a different controller', async () => {
    const native = installNative([orphan('a'), orphan('b')]);
    const { scheduleOrphanCheck, ORPHAN_SETTLE_MS, ORPHAN_CONFIRM_MS } = load();

    scheduleOrphanCheck();
    await run(ORPHAN_SETTLE_MS + ORPHAN_CONFIRM_MS);

    expect(native.dismissOrphan).not.toHaveBeenCalled();
  });

  it('gives up when a modal is presented while waiting to confirm', async () => {
    const native = installNative([orphan('a'), orphan('a')]);
    const { scheduleOrphanCheck, presentedModals, ORPHAN_SETTLE_MS, ORPHAN_CONFIRM_MS } = load();

    scheduleOrphanCheck();
    await run(ORPHAN_SETTLE_MS);
    presentedModals.enter();
    await run(ORPHAN_CONFIRM_MS * 3);

    expect(native.findOrphan).toHaveBeenCalledTimes(1);
    expect(native.dismissOrphan).not.toHaveBeenCalled();
  });

  it('does not look when a modal is presented once the settle time is over', async () => {
    const native = installNative([orphan('a'), orphan('a')]);
    const { scheduleOrphanCheck, presentedModals, ORPHAN_SETTLE_MS } = load();

    scheduleOrphanCheck();
    presentedModals.enter();
    await run(ORPHAN_SETTLE_MS * 2);

    expect(native.findOrphan).not.toHaveBeenCalled();
  });

  it('stops when the check is cancelled', async () => {
    const native = installNative([orphan('a'), orphan('a')]);
    const { scheduleOrphanCheck, cancelOrphanCheck, ORPHAN_SETTLE_MS, ORPHAN_CONFIRM_MS } = load();

    scheduleOrphanCheck();
    await run(ORPHAN_SETTLE_MS);
    cancelOrphanCheck();
    await run(ORPHAN_CONFIRM_MS * 3);

    expect(native.dismissOrphan).not.toHaveBeenCalled();
  });

  it('reports a controller that stayed on screen after the dismissal, and stops', async () => {
    const native = installNative([orphan('a'), orphan('a'), orphan('a')], 'blocked');
    const { scheduleOrphanCheck, ORPHAN_SETTLE_MS, ORPHAN_CONFIRM_MS } = load();

    scheduleOrphanCheck();
    await run(ORPHAN_SETTLE_MS + ORPHAN_CONFIRM_MS * 5);

    expect(native.dismissOrphan).toHaveBeenCalledTimes(1);
    expect(native.findOrphan).toHaveBeenCalledTimes(2);
    expect(mockReport).toHaveBeenCalledWith(
      'ios-modal-orphaned',
      'not-healed',
      expect.objectContaining({ round: '0' })
    );
  });

  it('reports nothing when the controller left by itself before it could be dismissed', async () => {
    const native = installNative([orphan('a'), orphan('a'), orphan('a')], 'gone');
    const { scheduleOrphanCheck, ORPHAN_SETTLE_MS, ORPHAN_CONFIRM_MS } = load();

    scheduleOrphanCheck();
    await run(ORPHAN_SETTLE_MS + ORPHAN_CONFIRM_MS * 5);

    expect(native.dismissOrphan).toHaveBeenCalledTimes(1);
    expect(native.findOrphan).toHaveBeenCalledTimes(2);
    expect(mockReport).not.toHaveBeenCalled();
  });

  it('clears stacked orphans one by one, up to the round limit', async () => {
    const ids = ['a', 'b', 'c', 'd'];
    let calls = 0;
    const native = installNative([]);
    native.findOrphan.mockImplementation(async () => orphan(ids[Math.floor(calls++ / 2)]));
    const { scheduleOrphanCheck, ORPHAN_SETTLE_MS, ORPHAN_CONFIRM_MS, ORPHAN_MAX_ROUNDS } = load();

    scheduleOrphanCheck();
    await run(ORPHAN_SETTLE_MS + ORPHAN_CONFIRM_MS * 20);

    expect(native.dismissOrphan.mock.calls.map(([id]) => id)).toEqual(
      ids.slice(0, ORPHAN_MAX_ROUNDS)
    );
    expect(mockReport.mock.calls.map(([, shape]) => shape)).toEqual([
      'healed',
      'healed-stacked',
      'healed-stacked',
    ]);
    expect(mockReport).toHaveBeenLastCalledWith(
      'ios-modal-orphaned',
      'healed-stacked',
      expect.objectContaining({ round: String(ORPHAN_MAX_ROUNDS - 1) })
    );
  });

  it('reports a native failure and never throws', async () => {
    const native = installNative([]);
    native.findOrphan.mockRejectedValue(new Error('native'));
    const { scheduleOrphanCheck, ORPHAN_SETTLE_MS } = load();

    scheduleOrphanCheck();
    await run(ORPHAN_SETTLE_MS);

    expect(mockHandleError).toHaveBeenCalledWith(expect.any(Error), 'modalOrphanGuard.inspect', {
      showSnackbar: false,
    });
  });
});
