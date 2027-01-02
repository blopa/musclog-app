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
import type { PremiumActionFailure, PremiumPlan } from '@/utils/premium/premiumState';

let overview: PremiumOverview | null = null;
let inFlight: Promise<void> | null = null;
let refreshGeneration = 0;
const { subscribe, notify } = createListeners();

export const subscribePremiumOverview = subscribe;

export function getPremiumOverview(): PremiumOverview | null {
  return overview;
}

export function refreshPremiumOverview({ force = false }: { force?: boolean } = {}): Promise<void> {
  if (force) {
    inFlight = null;
  }

  if (!inFlight) {
    const generation = ++refreshGeneration;
    const run = loadPremiumOverview()
      .then(async (next) => {
        if (generation !== refreshGeneration) {
          return;
        }

        overview = next;
        notify();
        await disableHostedIfRemoved(next.status, next.plan);
      })
      .catch(() => undefined)
      .finally(() => {
        if (inFlight === run) {
          inFlight = null;
        }
      });

    inFlight = run;
  }

  return inFlight;
}

type ActionResult =
  { ok: true; asksConsent: boolean } | { ok: false; failure: PremiumActionFailure };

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

    outcome = { ok: true, asksConsent: result.asksConsent };

    if (reload) {
      await refreshPremiumOverview({ force: true });
    }

    return true;
  } finally {
    endPremiumActivity(kind, outcome);
  }
}

export const subscribePremium = (plan: PremiumPlan) =>
  runPremiumAction('subscribe', (onProgress) => subscribeToPremium(plan, onProgress));

export const restorePremium = () => runPremiumAction('restore', restorePremiumAccess);

export const resetPremiumDevice = () =>
  runPremiumAction('reset', async () => {
    await resetPremiumOnThisDevice();

    return { ok: true, asksConsent: false };
  });

export async function setUseHostedAi(on: boolean): Promise<void> {
  await runPremiumAction(
    'toggle',
    async () => {
      await SettingsService.set(SETTINGS.useHostedAi, on);

      return { ok: true, asksConsent: false };
    },
    { reload: false }
  );
}

export function resetPremiumStore(): void {
  refreshGeneration += 1;
  overview = null;
  inFlight = null;
  notify();
}
