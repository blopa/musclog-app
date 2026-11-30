// What the supporter screen is doing, at module level so it outlives the screen: closing it during a
// purchase loses neither the result nor the message. Purchases and restores share Musclog Iron's busy
// lock (`utils/premium/premiumActivity.ts`), because both drive the same store SDK.
import type { SupporterProductId } from '@/constants/supporter';
import { SettingsService } from '@/database/services/SettingsService';
import type { SupporterOffer } from '@/services/premium/revenueCat';
import {
  loadSupporterOffers,
  purchaseSupporter,
  restoreSupporter,
  type SupporterResult,
} from '@/services/supporter/supporterService';
import { setSupporterIconBadge } from '@/services/supporter/supporterStore';
import { syncAppIconWithTheme } from '@/services/themeAppIcon';
import { createListeners } from '@/utils/createListeners';
import {
  beginPremiumActivity,
  endPremiumActivity,
  type PremiumActivityKind,
} from '@/utils/premium/premiumActivity';
import { isSupporterSellingEnabled } from '@/utils/supporter/supporterAvailability';
import type { SupporterFailure } from '@/utils/supporter/supporterReport';

export type SupporterOfferState =
  | { status: 'loading' }
  | { status: 'ready'; offers: SupporterOffer[] }
  | { status: 'error'; failure: SupporterFailure };

/** The message about the last action. A cancel says nothing. */
export type SupporterNotice =
  'thank_you' | 'restored' | 'restore_failed' | Exclude<SupporterFailure, 'cancelled' | 'busy'>;

export type SupporterScreenState = {
  offer: SupporterOfferState;
  notice: SupporterNotice | null;
  /** The amount being bought right now. */
  buying: SupporterProductId | null;
};

const INITIAL: SupporterScreenState = { offer: { status: 'loading' }, notice: null, buying: null };

let state: SupporterScreenState = INITIAL;
let offerInFlight: Promise<void> | null = null;
const { subscribe, notify } = createListeners();

function publish(patch: Partial<SupporterScreenState>): void {
  state = { ...state, ...patch };
  notify();
}

export const subscribeSupporterScreen = subscribe;

export function getSupporterScreenState(): SupporterScreenState {
  return state;
}

/** Reads the prices (and any support the store already shows). Concurrent callers share one read. */
export function refreshSupporterOffers(): Promise<void> {
  if (!offerInFlight) {
    // Prices already on screen stay there while they are read again.
    if (state.offer.status !== 'ready') {
      publish({ offer: { status: 'loading' } });
    }

    offerInFlight = loadSupporterOffers({ selling: isSupporterSellingEnabled() })
      .then((result) => {
        publish({
          offer: result.ok
            ? { status: 'ready', offers: result.offers }
            : { status: 'error', failure: result.failure },
        });
      })
      .catch(() => publish({ offer: { status: 'error', failure: 'failed' } }))
      .finally(() => {
        offerInFlight = null;
      });
  }

  return offerInFlight;
}

/** Moves the launcher icon to match; true when Android will apply it after the app is left. */
async function applyAppIcon(): Promise<boolean> {
  try {
    return await syncAppIconWithTheme(await SettingsService.getThemePreference());
  } catch {
    return false;
  }
}

function noticeFor(kind: PremiumActivityKind, failure: SupporterFailure): SupporterNotice | null {
  if (failure === 'cancelled' || failure === 'busy') {
    return null;
  }

  return failure === 'failed' && kind === 'supporterRestore' ? 'restore_failed' : failure;
}

async function runStoreAction(
  kind: PremiumActivityKind,
  success: 'thank_you' | 'restored',
  action: () => Promise<SupporterResult>
): Promise<boolean> {
  if (!beginPremiumActivity(kind)) {
    return false;
  }

  publish({ notice: null });

  try {
    const result = await action().catch((): SupporterResult => ({ ok: false, failure: 'failed' }));

    if (result.ok) {
      publish({ notice: success });

      return await applyAppIcon();
    }

    const { failure } = result;

    publish({
      notice: noticeFor(kind, failure),
      // Nothing can be bought here: the buttons go, the explanation stays.
      ...(failure === 'not_allowed' ? { offer: { status: 'error' as const, failure } } : {}),
    });

    return false;
  } finally {
    // The result is this store's; the Musclog Iron screen shows nothing of it.
    endPremiumActivity(kind, { ok: false, failure: null });
  }
}

/** Resolves true when the badged icon is waiting for the app to be left (Android). */
export function buySupport(productId: SupporterProductId): Promise<boolean> {
  return runStoreAction('supporter', 'thank_you', async () => {
    publish({ buying: productId });

    try {
      return await purchaseSupporter(productId);
    } finally {
      publish({ buying: null });
    }
  });
}

export function restoreSupport(): Promise<boolean> {
  return runStoreAction('supporterRestore', 'restored', restoreSupporter);
}

/** The "show the badge on the app icon" switch. Resolves as `buySupport` does. */
export async function setBadgeOnIcon(on: boolean): Promise<boolean> {
  await setSupporterIconBadge(on);

  return applyAppIcon();
}

/** A message belongs to the screen it was shown on: closing it forgets it. */
export function dismissSupporterNotice(): void {
  if (state.notice !== null) {
    publish({ notice: null });
  }
}

/** Tests only. */
export function resetSupporterActions(): void {
  state = INITIAL;
  offerInFlight = null;
  notify();
}
