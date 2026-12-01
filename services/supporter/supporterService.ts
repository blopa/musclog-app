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
  STORE_BACKEND_ERROR,
  STORE_CANCELLED,
  STORE_NOT_ALLOWED,
  STORE_PAYMENT_PENDING,
  STORE_PROBLEM_ERROR,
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
  } catch {}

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

  const storeUnreachable =
    isStoreNetworkError(code) || code === STORE_BACKEND_ERROR || code === STORE_PROBLEM_ERROR;

  return storeUnreachable ? 'network' : 'failed';
}

function storeFailure(stage: SupporterStage, e: unknown) {
  const code = storeErrorCodeOf(e);

  return failed(stage, failureOf(e, code), code);
}

async function connect(stage: SupporterStage): Promise<SupporterResult> {
  if (!revenueCatApiKey()) {
    return failed(stage, 'not_available');
  }

  let rcId: string;

  try {
    ({ rcId } = await getOrCreateDeviceKey());
  } catch {
    return failed(stage, 'device_key');
  }

  try {
    await ensureRevenueCatIdentity(rcId);
  } catch (e) {
    return storeFailure(stage, e);
  }

  return { ok: true };
}

export async function loadSupporterOffers({
  selling,
}: {
  selling: boolean;
}): Promise<SupporterOffersResult> {
  const connected = await connect('offer');

  if (!connected.ok) {
    return connected;
  }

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
    const bought = await buySupporterProduct(productId, () =>
      startPendingPurchase(productId, Date.now())
    );

    if (!bought) {
      return failed('purchase', 'not_available');
    }

    await noteCustomerInfo(bought.customerInfo);

    if (!isSupporterInfo(bought.customerInfo)) {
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

    return failed('purchase', failure, code);
  }
}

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
