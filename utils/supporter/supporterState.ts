import {
  SUPPORTER_ENTITLEMENT_ID,
  SUPPORTER_PENDING_TTL_MS,
  SUPPORTER_PRODUCT_IDS,
  type SupporterProductId,
} from '@/constants/supporter';
import { isRecord } from '@/utils/isRecord';

export type SupporterPending = {
  productId: SupporterProductId;
  sinceMs: number;
  awaitingApproval: boolean;
};

export type SupporterRecord = {
  owned: boolean;
  products: SupporterProductId[];
  iconBadge: boolean;
  pending: SupporterPending | null;
};

export const EMPTY_SUPPORTER_RECORD: SupporterRecord = {
  owned: false,
  products: [],
  iconBadge: true,
  pending: null,
};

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

export function activePending(record: SupporterRecord, nowMs: number): SupporterPending | null {
  return record.pending && !isPendingExpired(record.pending, nowMs) ? record.pending : null;
}

export function shouldBadgeIcon(record: SupporterRecord): boolean {
  return record.owned && record.iconBadge;
}
