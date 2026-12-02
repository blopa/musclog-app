import {
  createContext,
  createElement,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import { getCurrentRoute } from '@/utils/currentRoute';
import { reportModalEvent } from '@/utils/modalTelemetry';
import {
  createNestedModalTracker,
  forwardingTracker,
  NESTED_MODAL_MAX_HOLD_MS,
  type NestedModalTracker,
} from '@/utils/nestedModals';

export const NestedModalContext = createContext<NestedModalTracker | null>(null);

export function useRegisterNestedModal(presented: boolean) {
  const parent = useContext(NestedModalContext);

  useEffect(() => (presented && parent ? parent.enter() : undefined), [presented, parent]);
}

function useWhenIdle(active: boolean, tracker: NestedModalTracker, onIdle: () => void) {
  const onIdleRef = useRef(onIdle);

  useEffect(() => {
    onIdleRef.current = onIdle;
  });

  useEffect(() => {
    if (!active) {
      return undefined;
    }

    const startedAt = Date.now();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const check = () => {
      const wait = tracker.msUntilIdle();
      if (wait <= 0) {
        onIdleRef.current();
        return;
      }

      if (Date.now() - startedAt >= NESTED_MODAL_MAX_HOLD_MS) {
        const stillPresented = tracker.presentedCount();
        if (stillPresented > 0) {
          reportModalEvent('ios-modal-hold-expired', 'nested-still-presented', {
            stillPresented: String(stillPresented),
            route: getCurrentRoute(),
          });
        }

        onIdleRef.current();
        return;
      }

      timer = setTimeout(check, wait);
    };

    timer = setTimeout(check, tracker.msUntilIdle());

    return () => clearTimeout(timer);
  }, [active, tracker]);
}

// UIKit's dismissViewControllerAnimated: on a presented controller that has its own presented
// controller dismisses the child and leaves the parent on screen, while React Native still
// reports the parent as dismissed and unmounts its content: an empty full-screen modal remains.
export function useNestedModalGuard(visible: boolean) {
  const [tracker] = useState(() => createNestedModalTracker());
  const [held, setHeld] = useState(false);
  const [wasVisible, setWasVisible] = useState(visible);

  if (wasVisible !== visible) {
    setWasVisible(visible);
    setHeld(!visible && tracker.msUntilIdle() > 0);
  }

  const presented = visible || held;

  useRegisterNestedModal(presented);
  useWhenIdle(held, tracker, () => setHeld(false));

  return { tracker, presented };
}

export type NestedModalCloser = {
  tracker: NestedModalTracker;
  closing: boolean;
  closeAfterNested: () => void;
};

// For a host modal that its owner unmounts when it closes: the host cannot be held on screen, so
// the modals nested in it are taken down first and the host is closed once they have left.
export function useCloseAfterNestedModals(onClose: () => void): NestedModalCloser {
  const [tracker] = useState(() => createNestedModalTracker());
  const [closing, setClosing] = useState(false);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  });

  const closeAfterNested = useCallback(() => {
    if (tracker.msUntilIdle() > 0) {
      setClosing(true);
      return;
    }

    onCloseRef.current();
  }, [tracker]);

  useWhenIdle(closing, tracker, () => {
    setClosing(false);
    onCloseRef.current();
  });

  return { tracker, closing, closeAfterNested };
}

export function NestedModalScope({
  closer,
  children,
}: {
  closer: NestedModalCloser;
  children: ReactNode;
}) {
  const parent = useContext(NestedModalContext);
  const value = useMemo(() => forwardingTracker(closer.tracker, parent), [closer.tracker, parent]);

  return createElement(NestedModalContext.Provider, { value }, closer.closing ? null : children);
}
