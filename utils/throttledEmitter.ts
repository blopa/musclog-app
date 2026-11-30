export type ThrottledEmitter<T> = {
  push: (value: T) => void;
  flush: () => void;
  cancel: () => void;
};

type Clock = {
  now: () => number;
  setTimer: (callback: () => void, ms: number) => unknown;
  clearTimer: (handle: unknown) => void;
};

const SYSTEM_CLOCK: Clock = {
  now: () => Date.now(),
  setTimer: (callback, ms) => setTimeout(callback, ms),
  clearTimer: (handle) => clearTimeout(handle as ReturnType<typeof setTimeout>),
};

export function createThrottledEmitter<T>(
  emit: (value: T) => void,
  intervalMs: number,
  clock: Clock = SYSTEM_CLOCK
): ThrottledEmitter<T> {
  let lastEmitAt = Number.NEGATIVE_INFINITY;
  let held: { value: T } | null = null;
  let timer: unknown = null;

  const emitHeld = () => {
    if (timer !== null) {
      clock.clearTimer(timer);
      timer = null;
    }

    if (!held) {
      return;
    }

    const { value } = held;
    held = null;
    lastEmitAt = clock.now();
    emit(value);
  };

  return {
    push: (value) => {
      held = { value };
      const wait = lastEmitAt + intervalMs - clock.now();
      if (wait <= 0) {
        emitHeld();
        return;
      }

      if (timer === null) {
        timer = clock.setTimer(emitHeld, wait);
      }
    },
    flush: emitHeld,
    cancel: () => {
      held = null;
      if (timer !== null) {
        clock.clearTimer(timer);
        timer = null;
      }
    },
  };
}
