// The supporter purchases against the store, through RevenueCat. Native only (web stub beside it).
// Nothing here runs at module scope, and nothing runs at boot unless a purchase is still pending.
//
// It shares the device's key-derived RevenueCat id with Musclog Iron and must not disturb Iron: it
// never writes Iron's state, never resets the device key, and restores only when asked to (RevenueCat
// moves a restored or newly bought subscription to this id).
import type { SupporterProductId } from '@/constants/supporter';
import { getOrCreateDeviceKey, loadDeviceKeyInfo } from '@/services/premium/deviceKeyStore';
import {
  buySupporterProduct,
  ensureRevenueCatIdentity,
  getFreshCustomerInfo,
  getSupporterOffers,
  isStoreNetworkError,
  restorePurchases,
  revenueCatApiKey,
  STORE_ALREADY_PURCHASED,
  STORE_CANCELLED,
  STORE_NOT_ALLOWED,
  STORE_PAYMENT_PENDING,
  storeErrorCodeOf,
  type SupporterOffer,
} from '@/services/premium/revenueCat';
import {
  clearPendingPurchase,
  loadSupporterRecord,
  markPendingAwaitingApproval,
  noteCustomerInfo,
  startPendingPurchase,
} from '@/services/supporter/supporterStore';
import { captureMessage } from '@/utils/sentry';
import {
  type SupporterFailure,
  supporterFailureReport,
  type SupporterStage,
} from '@/utils/supporter/supporterReport';
import { isPendingExpired, isSupporterInfo } from '@/utils/supporter/supporterState';

export type SupporterResult = { ok: true } | { ok: false; failure: SupporterFailure };

export type SupporterOffersResult =
  { ok: true; offers: SupporterOffer[] } | { ok: false; failure: SupporterFailure };

/** Reports a fault (and nothing else) and hands the failure back. Never throws. */
function failed(
  stage: SupporterStage,
  failure: SupporterFailure,
  storeErrorCode?: string
): { ok: false; failure: SupporterFailure } {
  try {
    const report = supporterFailureReport(stage, failure, storeErrorCode);

    if (report) {
      void captureMessage(report.message, {
        level: report.level,
        tags: report.tags,
        fingerprint: report.fingerprint,
      }).catch(() => {});
    }
  } catch {
    // Reporting must never change what the person sees.
  }

  return { ok: false, failure };
}

function failureOf(e: unknown, code: string | undefined): SupporterFailure {
  if ((e as { userCancelled?: boolean } | null)?.userCancelled || code === STORE_CANCELLED) {
    return 'cancelled';
  }

  if (code === STORE_NOT_ALLOWED) {
    return 'not_allowed';
  }

  if (code === STORE_PAYMENT_PENDING) {
    return 'pending';
  }

  return isStoreNetworkError(code) ? 'network' : 'failed';
}

function storeFailure(stage: SupporterStage, e: unknown) {
  const code = storeErrorCodeOf(e);

  return failed(stage, failureOf(e, code), code);
}

/** Points RevenueCat at this device's id, making the key on first use. */
async function connect(stage: SupporterStage): Promise<SupporterResult> {
  if (!revenueCatApiKey()) {
    return failed(stage, 'not_available');
  }

  let rcId: string;

  try {
    ({ rcId } = await getOrCreateDeviceKey());
  } catch {
    // A damaged key is shown, never replaced: a new key would orphan a Musclog Iron enrollment.
    return failed(stage, 'device_key');
  }

  try {
    await ensureRevenueCatIdentity(rcId);
  } catch (e) {
    return storeFailure(stage, e);
  }

  return { ok: true };
}

/**
 * What the supporter screen needs on opening. It records any support the store already shows for
 * this id (an iPhone reinstall usually keeps the id) and, where buying is offered, reads the prices.
 */
export async function loadSupporterOffers({
  selling,
}: {
  selling: boolean;
}): Promise<SupporterOffersResult> {
  const connected = await connect('offer');

  if (!connected.ok) {
    return connected;
  }

  // Best effort and beside the prices: its failure must not hide them.
  const noted = getFreshCustomerInfo()
    .then(noteCustomerInfo)
    .catch(() => false);

  if (!selling) {
    await noted;

    return { ok: true, offers: [] };
  }

  try {
    const [offers] = await Promise.all([getSupporterOffers(), noted]);

    return offers.length > 0 ? { ok: true, offers } : failed('offer', 'not_available');
  } catch (e) {
    return storeFailure('offer', e);
  }
}

/** Store-verified restore, only ever on a tap. */
export async function restoreSupporter(): Promise<SupporterResult> {
  const connected = await connect('restore');

  if (!connected.ok) {
    return connected;
  }

  try {
    const info = await restorePurchases();

    await noteCustomerInfo(info);

    return isSupporterInfo(info) ? { ok: true } : failed('restore', 'nothing_found');
  } catch (e) {
    return storeFailure('restore', e);
  }
}

export async function purchaseSupporter(productId: SupporterProductId): Promise<SupporterResult> {
  const connected = await connect('purchase');

  if (!connected.ok) {
    return connected;
  }

  try {
    // Marked before the store sheet: if the app dies during it, the next start checks the result.
    const bought = await buySupporterProduct(productId, () =>
      startPendingPurchase(productId, Date.now())
    );

    if (!bought) {
      return failed('purchase', 'not_available');
    }

    await noteCustomerInfo(bought.customerInfo);

    if (!isSupporterInfo(bought.customerInfo)) {
      // Charged but not shown as a supporter: left pending, so it is checked again.
      return failed('purchase', 'failed', 'no_entitlement');
    }

    await clearPendingPurchase();

    return { ok: true };
  } catch (e) {
    const code = storeErrorCodeOf(e);

    if (code === STORE_ALREADY_PURCHASED) {
      await clearPendingPurchase();

      return restoreSupporter();
    }

    const failure = failureOf(e, code);

    if (failure === 'pending') {
      await markPendingAwaitingApproval();
    } else if (failure === 'cancelled' || failure === 'not_allowed') {
      await clearPendingPurchase();
    }

    // After a dropped connection or an unknown error the result is unknown: it stays pending.
    return failed('purchase', failure, code);
  }
}

/** Looks again at a purchase that had no result. Does nothing (no SDK) when none is pending. */
export async function checkPendingSupporter(): Promise<void> {
  const { pending } = await loadSupporterRecord();

  if (!pending) {
    return;
  }

  if (isPendingExpired(pending, Date.now())) {
    await clearPendingPurchase();

    return;
  }

  if (!revenueCatApiKey()) {
    return;
  }

  try {
    // Never makes a key: with none, nothing was bought under this install.
    const key = await loadDeviceKeyInfo();

    if (!key) {
      await clearPendingPurchase();

      return;
    }

    await ensureRevenueCatIdentity(key.rcId);
    await noteCustomerInfo(await getFreshCustomerInfo());
  } catch (e) {
    storeFailure('check', e);
  }
}
