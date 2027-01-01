import { useIsFocused } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';

import { isStaticExport } from '@/constants/platform';
import { useAppLock } from '@/context/AppLockContext';
import { whatsNewReleases } from '@/data/whatsNew/releases';
import { waitForDbReady } from '@/database/dbReady';
import { getAppVersion } from '@/utils/appVersion';
import { isOnboardingCompleted } from '@/utils/onboardingService';
import { loadWhatsNewContext } from '@/utils/whatsNew/context';
import { selectWhatsNewFlow, type WhatsNewFlow } from '@/utils/whatsNew/flow';
import { getWhatsNewSeenThrough, markWhatsNewSeenThrough } from '@/utils/whatsNew/storage';

let evaluation: Promise<WhatsNewFlow | null> | undefined;
let handled = false;

export function resetWhatsNewAutoFlowSession() {
  evaluation = undefined;
  handled = false;
}

export function skipWhatsNewThisSession() {
  handled = true;
}

async function evaluate(isNutritionLocked: boolean): Promise<WhatsNewFlow | null> {
  await waitForDbReady();
  if (!(await isOnboardingCompleted())) {
    evaluation = undefined;
    return null;
  }

  const currentVersion = getAppVersion();
  const flow = selectWhatsNewFlow({
    releases: whatsNewReleases,
    currentVersion,
    seenThrough: await getWhatsNewSeenThrough(),
    context: await loadWhatsNewContext({ isNutritionLocked }),
  });
  if (!flow.pages.length) {
    await markWhatsNewSeenThrough(currentVersion);
    handled = true;
    return null;
  }

  return flow;
}

export function useWhatsNewAutoFlow() {
  const focused = useIsFocused();
  const { isLocked, pending: isLockPending } = useAppLock();
  const isNutritionLocked = isLocked('nutrition');
  const [flow, setFlow] = useState<WhatsNewFlow | null>(null);

  useEffect(() => {
    if (isStaticExport || !focused || handled || isLockPending) {
      return;
    }

    let cancelled = false;
    evaluation ??= evaluate(isNutritionLocked).catch((error) => {
      evaluation = undefined;
      if (__DEV__) {
        console.warn('[WhatsNew] Could not check announcements', error);
      }

      return null;
    });
    void evaluation.then((selected) => {
      if (!cancelled && !handled) {
        setFlow(selected);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [focused, isLockPending, isNutritionLocked]);

  const dismiss = useCallback(async () => {
    await markWhatsNewSeenThrough(getAppVersion());
    handled = true;
    setFlow(null);
  }, []);

  return { flow, visible: focused && !handled && !!flow, dismiss };
}
