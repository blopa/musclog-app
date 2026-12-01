export function topSnackbarHost(hostIds: readonly number[]): number | null {
  return hostIds.length > 0 ? Math.max(...hostIds) : null;
}

type OutsideTouchOptions = {
  dismissAll: () => void;
  defer?: (run: () => void) => void;
};

export type OutsideTouchDismissal = {
  setShowing: (showing: boolean) => void;
  onAppTouchStart: () => false;
  onSnackbarTouchStart: () => false;
};

export function createOutsideTouchDismissal({
  dismissAll,
  defer = queueMicrotask,
}: OutsideTouchOptions): OutsideTouchDismissal {
  let showing = false;
  let pending = false;
  let touchedSnackbar = false;

  const settle = () => {
    pending = false;
    const outside = !touchedSnackbar;
    touchedSnackbar = false;
    if (outside) {
      dismissAll();
    }
  };

  return {
    setShowing: (next) => {
      showing = next;
    },
    onAppTouchStart: () => {
      if (showing && !pending) {
        pending = true;
        touchedSnackbar = false;
        defer(settle);
      }

      return false;
    },
    onSnackbarTouchStart: () => {
      touchedSnackbar = true;
      return false;
    },
  };
}
