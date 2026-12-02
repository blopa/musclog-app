export const NESTED_MODAL_SETTLE_MS = 700;
export const NESTED_MODAL_POLL_MS = 100;
export const NESTED_MODAL_MAX_HOLD_MS = 1500;

export type NestedModalTracker = {
  enter: () => () => void;
  msUntilIdle: () => number;
  presentedCount: () => number;
};

export function createNestedModalTracker(now: () => number = Date.now): NestedModalTracker {
  let presented = 0;
  let lastLeftAt = Number.NEGATIVE_INFINITY;

  return {
    enter: () => {
      let left = false;
      presented += 1;

      return () => {
        if (left) {
          return;
        }

        left = true;
        presented -= 1;
        lastLeftAt = now();
      };
    },
    presentedCount: () => presented,
    msUntilIdle: () => {
      if (presented > 0) {
        return NESTED_MODAL_POLL_MS;
      }

      return Math.max(0, lastLeftAt + NESTED_MODAL_SETTLE_MS - now());
    },
  };
}

export function forwardingTracker(
  own: NestedModalTracker,
  parent: NestedModalTracker | null
): NestedModalTracker {
  if (!parent) {
    return own;
  }

  return {
    enter: () => {
      const leaveOwn = own.enter();
      const leaveParent = parent.enter();

      return () => {
        leaveOwn();
        leaveParent();
      };
    },
    presentedCount: own.presentedCount,
    msUntilIdle: own.msUntilIdle,
  };
}
