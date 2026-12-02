import { createContext, useContext, useEffect, useState } from 'react';

import { getCurrentRoute } from '@/utils/currentRoute';
import { reportModalEvent } from '@/utils/modalTelemetry';
import {
  createNestedModalTracker,
  NESTED_MODAL_MAX_HOLD_MS,
  type NestedModalTracker,
} from '@/utils/nestedModals';

export const NestedModalContext = createContext<NestedModalTracker | null>(null);

// UIKit's dismissViewControllerAnimated: on a presented controller that has its own presented
// controller dismisses the child and leaves the parent on screen, while React Native still
// reports the parent as dismissed and unmounts its content: an empty full-screen modal remains.
export function useNestedModalGuard(visible: boolean) {
  const parent = useContext(NestedModalContext);
  const [tracker] = useState(() => createNestedModalTracker());
  const [held, setHeld] = useState(false);
  const [wasVisible, setWasVisible] = useState(visible);

  if (wasVisible !== visible) {
    setWasVisible(visible);
    setHeld(!visible && tracker.msUntilIdle() > 0);
  }

  const presented = visible || held;

  useEffect(() => (presented && parent ? parent.enter() : undefined), [presented, parent]);

  useEffect(() => {
    if (!held) {
      return undefined;
    }

    const startedAt = Date.now();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const check = () => {
      const wait = tracker.msUntilIdle();
      if (wait <= 0) {
        setHeld(false);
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

        setHeld(false);
        return;
      }

      timer = setTimeout(check, wait);
    };

    timer = setTimeout(check, tracker.msUntilIdle());

    return () => clearTimeout(timer);
  }, [held, tracker]);

  return { tracker, presented };
}
