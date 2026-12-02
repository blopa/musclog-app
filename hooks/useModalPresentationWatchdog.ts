import { useCallback, useContext, useEffect, useRef } from 'react';
import { AppState, Platform } from 'react-native';

import { NestedModalContext } from '@/hooks/useNestedModalGuard';
import { getCurrentRoute } from '@/utils/currentRoute';
import { dropShape, reportModalEvent } from '@/utils/modalTelemetry';
import { createNestedModalTracker } from '@/utils/nestedModals';

export const MODAL_PRESENTATION_TIMEOUT_MS = 3000;

const presentedModals = createNestedModalTracker();

// React Native fires onShow from the completion block of presentViewController: when UIKit drops
// the request (the controller it was asked to present from is already presenting), it never runs.
export function useModalPresentationWatchdog(presented: boolean, onShow?: () => void) {
  const nested = useContext(NestedModalContext) !== null;
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => {
    if (!presented || Platform.OS !== 'ios') {
      return undefined;
    }

    const leave = presentedModals.enter();

    const arm = () => {
      timer.current = setTimeout(() => {
        if (AppState.currentState !== 'active') {
          arm();
          return;
        }

        const others = Math.max(0, presentedModals.presentedCount() - 1);
        reportModalEvent('ios-modal-not-presented', dropShape(nested, others), {
          nested: String(nested),
          others: String(others),
          route: getCurrentRoute(),
        });
      }, MODAL_PRESENTATION_TIMEOUT_MS);
    };

    arm();

    return () => {
      clearTimeout(timer.current);
      leave();
    };
  }, [presented, nested]);

  return useCallback(() => {
    clearTimeout(timer.current);
    onShow?.();
  }, [onShow]);
}
