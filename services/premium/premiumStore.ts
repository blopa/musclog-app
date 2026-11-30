import { SETTINGS } from '@/constants/settingDefinitions';
import { SettingsService } from '@/database/services/SettingsService';
import {
  disableHostedIfRemoved,
  loadPremiumOverview,
  type PremiumOverview,
  resetPremiumOnThisDevice,
  restorePremiumAccess,
  subscribeToPremium,
} from '@/services/premium/premiumActions';
import { createListeners } from '@/utils/createListeners';
import {
  beginPremiumActivity,
  endPremiumActivity,
  type PremiumActivityKind,
  type PremiumActivityOutcome,
  type PremiumProgress,
  reportPremiumProgress,
} from '@/utils/premium/premiumActivity';
import type { PremiumActionFailure } from '@/utils/premium/premiumState';

let overview: PremiumOverview | null = null;
let inFlight: Promise<void> | null = null;
const { subscribe, notify } = createListeners();

export const subscribePremiumOverview = subscribe;

export function getPremiumOverview(): PremiumOverview | null {
  return overview;
}

export function refreshPremiumOverview(): Promise<void> {
  if (!inFlight) {
    const run = loadPremiumOverview()
      .then(async (next) => {
        overview = next;
        notify();
        await disableHostedIfRemoved(next.status);
      })
      .catch(() => undefined)
      .finally(() => {
        inFlight = null;
      });

    inFlight = run;
  }

  return inFlight;
}

type ActionResult = { ok: true } | { ok: false; failure: PremiumActionFailure };

export async function runPremiumAction(
  kind: PremiumActivityKind,
  action: (onProgress: (stage: PremiumProgress) => void) => Promise<ActionResult>,
  { reload = true }: { reload?: boolean } = {}
): Promise<boolean> {
  if (!beginPremiumActivity(kind)) {
    return false;
  }

  let outcome: PremiumActivityOutcome = { ok: false, failure: null };

  try {
    const result = await action(reportPremiumProgress);

    if (!result.ok) {
      outcome = { ok: false, failure: result.failure };

      return false;
    }

    outcome = { ok: true };

    if (reload) {
      await refreshPremiumOverview();
    }

    return true;
  } finally {
    endPremiumActivity(kind, outcome);
  }
}

export const subscribePremium = () => runPremiumAction('subscribe', subscribeToPremium);

export const restorePremium = () => runPremiumAction('restore', restorePremiumAccess);

export const resetPremiumDevice = () =>
  runPremiumAction('reset', async () => {
    await resetPremiumOnThisDevice();

    return { ok: true };
  });

export async function setUseHostedAi(on: boolean): Promise<void> {
  await runPremiumAction(
    'toggle',
    async () => {
      await SettingsService.set(SETTINGS.useHostedAi, on);

      return { ok: true };
    },
    { reload: false }
  );
}

export function resetPremiumStore(): void {
  overview = null;
  inFlight = null;
  notify();
}
