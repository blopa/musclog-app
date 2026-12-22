import {
  createOutsideTouchDismissal,
  topSnackbarHost,
  topSnackbarHostIsRoot,
} from '../snackbarLayer';

describe('topSnackbarHost', () => {
  it('has no host when none is mounted', () => {
    expect(topSnackbarHost([])).toBeNull();
  });

  it('picks the newest host', () => {
    expect(topSnackbarHost([3, 9, 5])).toBe(9);
  });
});

describe('topSnackbarHostIsRoot', () => {
  it('counts as the app dock when no host is mounted', () => {
    expect(topSnackbarHostIsRoot([])).toBe(true);
  });

  it('is the app dock while only the root host is mounted', () => {
    expect(topSnackbarHostIsRoot([{ id: 1, isRoot: true }])).toBe(true);
  });

  it('moves to the newest modal host and back when it unmounts', () => {
    const root = { id: 1, isRoot: true };
    const modal = { id: 4, isRoot: false };

    expect(topSnackbarHostIsRoot([root, modal])).toBe(false);
    expect(topSnackbarHostIsRoot([modal, root])).toBe(false);
    expect(topSnackbarHostIsRoot([root])).toBe(true);
  });
});

describe('createOutsideTouchDismissal', () => {
  function setup() {
    const deferred: Array<() => void> = [];
    const defer = jest.fn((run: () => void) => {
      deferred.push(run);
    });
    const dismissAll = jest.fn();
    const dismissal = createOutsideTouchDismissal({ dismissAll, defer });
    const runDeferred = () => {
      deferred.splice(0).forEach((run) => run());
    };
    return { dismissal, defer, dismissAll, runDeferred };
  }

  it('never takes an app touch or a snackbar touch', () => {
    const { dismissal } = setup();
    dismissal.setShowing(true);

    expect(dismissal.onAppTouchStart()).toBe(false);
    expect(dismissal.onSnackbarTouchStart()).toBe(false);
  });

  it('dismisses after an outside touch', () => {
    const { dismissal, dismissAll, runDeferred } = setup();
    dismissal.setShowing(true);

    dismissal.onAppTouchStart();
    runDeferred();

    expect(dismissAll).toHaveBeenCalledTimes(1);
  });

  it('does not dismiss when the touch landed on a snackbar', () => {
    const { dismissal, dismissAll, runDeferred } = setup();
    dismissal.setShowing(true);

    dismissal.onAppTouchStart();
    dismissal.onSnackbarTouchStart();
    runDeferred();

    expect(dismissAll).not.toHaveBeenCalled();
  });

  it('starts as not showing, so an app touch schedules nothing and never dismisses', () => {
    const { dismissal, defer, dismissAll, runDeferred } = setup();

    dismissal.onAppTouchStart();
    runDeferred();

    expect(defer).not.toHaveBeenCalled();
    expect(dismissAll).not.toHaveBeenCalled();
  });

  it('schedules nothing after the snackbar was hidden again', () => {
    const { dismissal, defer, dismissAll, runDeferred } = setup();
    dismissal.setShowing(true);
    dismissal.setShowing(false);

    dismissal.onAppTouchStart();
    runDeferred();

    expect(defer).not.toHaveBeenCalled();
    expect(dismissAll).not.toHaveBeenCalled();
  });

  it('schedules a single check for repeated app touches before it runs', () => {
    const { dismissal, defer, dismissAll, runDeferred } = setup();
    dismissal.setShowing(true);

    dismissal.onAppTouchStart();
    dismissal.onAppTouchStart();
    runDeferred();

    expect(defer).toHaveBeenCalledTimes(1);
    expect(dismissAll).toHaveBeenCalledTimes(1);
  });

  it('ignores a stray snackbar touch that had no app touch before it', () => {
    const { dismissal, dismissAll, runDeferred } = setup();
    dismissal.setShowing(true);

    dismissal.onSnackbarTouchStart();
    dismissal.onAppTouchStart();
    runDeferred();

    expect(dismissAll).toHaveBeenCalledTimes(1);
  });

  it('dismisses on an outside touch that follows a settled snackbar touch', () => {
    const { dismissal, dismissAll, runDeferred } = setup();
    dismissal.setShowing(true);

    dismissal.onAppTouchStart();
    dismissal.onSnackbarTouchStart();
    runDeferred();
    dismissal.onAppTouchStart();
    runDeferred();

    expect(dismissAll).toHaveBeenCalledTimes(1);
  });

  it('defaults to a microtask when no defer is given', async () => {
    const dismissAll = jest.fn();
    const dismissal = createOutsideTouchDismissal({ dismissAll });
    dismissal.setShowing(true);

    dismissal.onAppTouchStart();
    await Promise.resolve();

    expect(dismissAll).toHaveBeenCalledTimes(1);
  });
});
