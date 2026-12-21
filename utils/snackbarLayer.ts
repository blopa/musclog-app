export type SnackbarHostEntry = { id: number; isRoot: boolean };

export function topSnackbarHost(hostIds: readonly number[]): number | null {
  return hostIds.length > 0 ? Math.max(...hostIds) : null;
}

export function topSnackbarHostIsRoot(hosts: readonly SnackbarHostEntry[]): boolean {
  const topId = topSnackbarHost(hosts.map((host) => host.id));
  return topId === null || hosts.some((host) => host.id === topId && host.isRoot);
}

export const SNACKBAR_DOCK_TEST_ID = 'snackbar-dock';

export function isInsideSnackbarDock(target: EventTarget | null): boolean {
  return (
    target instanceof Element && target.closest(`[data-testid="${SNACKBAR_DOCK_TEST_ID}"]`) !== null
  );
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
