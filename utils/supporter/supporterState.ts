// The device-local supporter record and its rules. Pure: no React Native, no storage, no SDK.
import {
  SUPPORTER_ENTITLEMENT_ID,
  SUPPORTER_PENDING_TTL_MS,
  SUPPORTER_PRODUCT_IDS,
  type SupporterProductId,
} from '@/constants/supporter';
import { isRecord } from '@/utils/isRecord';

/**
 * A purchase that was started and has no known result yet: the app was closed during it, the
 * connection dropped, or the store is waiting for approval (`awaitingApproval`).
 */
export type SupporterPending = {
  productId: SupporterProductId;
  sinceMs: number;
  awaitingApproval: boolean;
};

export type SupporterRecord = {
  /** The store has shown this person's support at least once. Never set back to false. */
  owned: boolean;
  /** The amounts the store has shown as bought. Only ever grows. */
  products: SupporterProductId[];
  /** Whether the person wants the badge on the app icon too. */
  iconBadge: boolean;
  pending: SupporterPending | null;
};

export const EMPTY_SUPPORTER_RECORD: SupporterRecord = {
  owned: false,
  products: [],
  iconBadge: true,
  pending: null,
};

/** What is read from RevenueCat's CustomerInfo (see `summarizeCustomerInfo`). */
export type SupporterCustomerInfo = {
  activeEntitlementIds: readonly string[];
  allPurchasedProductIdentifiers: readonly string[];
};

export function isSupporterProductId(value: unknown): value is SupporterProductId {
  return SUPPORTER_PRODUCT_IDS.some((id) => id === value);
}

function parsePending(value: unknown): SupporterPending | null {
  if (!isRecord(value) || !isSupporterProductId(value.productId)) {
    return null;
  }

  const { sinceMs } = value;

  if (typeof sinceMs !== 'number' || !Number.isFinite(sinceMs)) {
    return null;
  }

  return {
    productId: value.productId,
    sinceMs,
    awaitingApproval: value.awaitingApproval === true,
  };
}

/** Tolerant: anything unreadable falls back field by field to the empty record. Never throws. */
export function parseSupporterRecord(raw: unknown): SupporterRecord {
  let data: unknown = null;

  if (typeof raw === 'string') {
    try {
      data = JSON.parse(raw);
    } catch {
      data = null;
    }
  }

  if (!isRecord(data)) {
    return { ...EMPTY_SUPPORTER_RECORD, products: [] };
  }

  const stored: unknown[] = Array.isArray(data.products) ? data.products : [];

  return {
    owned: data.owned === true,
    products: SUPPORTER_PRODUCT_IDS.filter((id) => stored.includes(id)),
    iconBadge: data.iconBadge !== false,
    pending: parsePending(data.pending),
  };
}

export function isSupporterInfo(info: SupporterCustomerInfo): boolean {
  return info.activeEntitlementIds.includes(SUPPORTER_ENTITLEMENT_ID);
}

/**
 * Adds what the store shows to the record. An answer without the `supporter` entitlement (empty,
 * failed, refunded, another store account) changes nothing: support is never taken away. A pending
 * purchase is settled once its own product shows up. Returns the same object when nothing changed.
 */
export function applyCustomerInfo(
  record: SupporterRecord,
  info: SupporterCustomerInfo
): SupporterRecord {
  if (!isSupporterInfo(info)) {
    return record;
  }

  const products = SUPPORTER_PRODUCT_IDS.filter(
    (id) => record.products.includes(id) || info.allPurchasedProductIdentifiers.includes(id)
  );
  const pending =
    record.pending && products.includes(record.pending.productId) ? null : record.pending;

  if (record.owned && products.length === record.products.length && pending === record.pending) {
    return record;
  }

  return { ...record, owned: true, products, pending };
}

export function isPendingExpired(pending: SupporterPending, nowMs: number): boolean {
  return nowMs - pending.sinceMs >= SUPPORTER_PENDING_TTL_MS;
}

/** The pending purchase still worth checking on, or null. */
export function activePending(record: SupporterRecord, nowMs: number): SupporterPending | null {
  return record.pending && !isPendingExpired(record.pending, nowMs) ? record.pending : null;
}

export function shouldBadgeIcon(record: SupporterRecord): boolean {
  return record.owned && record.iconBadge;
}
