import {
  createNestedModalTracker,
  forwardingTracker,
  NESTED_MODAL_POLL_MS,
  NESTED_MODAL_SETTLE_MS,
} from '../nestedModals';

describe('createNestedModalTracker', () => {
  function setup() {
    let time = 10_000;
    const tracker = createNestedModalTracker(() => time);

    return {
      tracker,
      advance: (ms: number) => {
        time += ms;
      },
    };
  }

  it('is idle before any nested modal was presented', () => {
    expect(setup().tracker.msUntilIdle()).toBe(0);
  });

  it('counts the nested modals that are presented right now', () => {
    const { tracker } = setup();
    const leaveFirst = tracker.enter();
    tracker.enter();

    expect(tracker.presentedCount()).toBe(2);

    leaveFirst();
    leaveFirst();

    expect(tracker.presentedCount()).toBe(1);
  });

  it('asks to poll while a nested modal is presented', () => {
    const { tracker } = setup();
    tracker.enter();

    expect(tracker.msUntilIdle()).toBe(NESTED_MODAL_POLL_MS);
  });

  it('keeps waiting for the dismissal animation after the last nested modal left', () => {
    const { tracker, advance } = setup();
    const leave = tracker.enter();
    advance(2_000);
    leave();

    expect(tracker.msUntilIdle()).toBe(NESTED_MODAL_SETTLE_MS);

    advance(NESTED_MODAL_SETTLE_MS - 1);
    expect(tracker.msUntilIdle()).toBe(1);

    advance(1);
    expect(tracker.msUntilIdle()).toBe(0);
  });

  it('waits for every nested modal, not just the first one to leave', () => {
    const { tracker, advance } = setup();
    const leaveFirst = tracker.enter();
    const leaveSecond = tracker.enter();
    leaveFirst();
    advance(NESTED_MODAL_SETTLE_MS * 2);

    expect(tracker.msUntilIdle()).toBe(NESTED_MODAL_POLL_MS);

    leaveSecond();
    expect(tracker.msUntilIdle()).toBe(NESTED_MODAL_SETTLE_MS);
  });

  it('ignores a second leave of the same nested modal', () => {
    const { tracker, advance } = setup();
    const leave = tracker.enter();
    tracker.enter();
    leave();
    advance(NESTED_MODAL_SETTLE_MS);
    leave();

    expect(tracker.msUntilIdle()).toBe(NESTED_MODAL_POLL_MS);
  });

  it('reads the real clock by default', () => {
    const tracker = createNestedModalTracker();
    tracker.enter()();

    expect(tracker.msUntilIdle()).toBeGreaterThan(0);
    expect(tracker.msUntilIdle()).toBeLessThanOrEqual(NESTED_MODAL_SETTLE_MS);
  });
});

describe('forwardingTracker', () => {
  it('is the own tracker when there is no parent', () => {
    const own = createNestedModalTracker();

    expect(forwardingTracker(own, null)).toBe(own);
  });

  it('registers a nested modal with both trackers and answers for its own', () => {
    let time = 10_000;
    const own = createNestedModalTracker(() => time);
    const parent = createNestedModalTracker(() => time);
    const tracker = forwardingTracker(own, parent);

    const leave = tracker.enter();
    expect(own.msUntilIdle()).toBe(NESTED_MODAL_POLL_MS);
    expect(parent.msUntilIdle()).toBe(NESTED_MODAL_POLL_MS);
    expect(tracker.msUntilIdle()).toBe(NESTED_MODAL_POLL_MS);

    leave();
    time += NESTED_MODAL_SETTLE_MS;
    expect(own.msUntilIdle()).toBe(0);
    expect(parent.msUntilIdle()).toBe(0);
  });

  it('counts the modals presented in its own tracker, not the parent', () => {
    const own = createNestedModalTracker();
    const parent = createNestedModalTracker();
    parent.enter();
    const tracker = forwardingTracker(own, parent);

    const leave = tracker.enter();
    expect(tracker.presentedCount()).toBe(1);
    expect(parent.presentedCount()).toBe(2);

    leave();
    expect(tracker.presentedCount()).toBe(0);
    expect(parent.presentedCount()).toBe(1);
  });
});
