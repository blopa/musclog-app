import { useCallback, useContext, useEffect, useRef } from 'react';
import { AppState } from 'react-native';

import { NestedModalContext } from '@/hooks/useNestedModalGuard';
import { cancelOrphanCheck, scheduleOrphanCheck } from '@/services/modalOrphanGuard';
import { getCurrentRoute } from '@/utils/currentRoute';
import { dropShape, reportModalEvent } from '@/utils/modalTelemetry';
import { presentedModals } from '@/utils/presentedModals';

export const MODAL_PRESENTATION_TIMEOUT_MS = 3000;

// React Native fires onShow from the completion block of presentViewController: when UIKit drops
// the request (the controller it was asked to present from is already presenting), it never runs.
export function useModalPresentationWatchdog(
  presented: boolean,
  onShow?: () => void,
  modalOrigin = 'unknown'
) {
  const nested = useContext(NestedModalContext) !== null;
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => {
    if (!presented) {
      return undefined;
    }

    cancelOrphanCheck();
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
          modal: modalOrigin,
        });
      }, MODAL_PRESENTATION_TIMEOUT_MS);
    };

    arm();

    return () => {
      clearTimeout(timer.current);
      leave();

      if (presentedModals.presentedCount() === 0) {
        scheduleOrphanCheck();
      }
    };
  }, [presented, nested, modalOrigin]);

  return useCallback(() => {
    clearTimeout(timer.current);
    onShow?.();
  }, [onShow]);
}
