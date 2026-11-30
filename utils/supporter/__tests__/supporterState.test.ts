import { SUPPORTER_PENDING_TTL_MS } from '@/constants/supporter';
import {
  activePending,
  applyCustomerInfo,
  EMPTY_SUPPORTER_RECORD,
  isPendingExpired,
  parseSupporterRecord,
  shouldBadgeIcon,
  type SupporterRecord,
} from '@/utils/supporter/supporterState';

const SMALL = 'musclog_supporter_small';
const MEDIUM = 'musclog_supporter_medium';
const LARGE = 'musclog_supporter_large';

const supporterInfo = (products: string[] = []) => ({
  activeEntitlementIds: ['supporter'],
  allPurchasedProductIdentifiers: products,
});

describe('parseSupporterRecord', () => {
  it('reads an empty record for missing, non-string or broken input', () => {
    expect(parseSupporterRecord(null)).toEqual(EMPTY_SUPPORTER_RECORD);
    expect(parseSupporterRecord(undefined)).toEqual(EMPTY_SUPPORTER_RECORD);
    expect(parseSupporterRecord(42)).toEqual(EMPTY_SUPPORTER_RECORD);
    expect(parseSupporterRecord('{not json')).toEqual(EMPTY_SUPPORTER_RECORD);
    expect(parseSupporterRecord('[1,2]')).toEqual(EMPTY_SUPPORTER_RECORD);
  });

  it('defaults the icon badge to on', () => {
    expect(parseSupporterRecord(JSON.stringify({ owned: true })).iconBadge).toBe(true);
    expect(parseSupporterRecord(JSON.stringify({ iconBadge: false })).iconBadge).toBe(false);
    expect(parseSupporterRecord(JSON.stringify({ iconBadge: 'no' })).iconBadge).toBe(true);
  });

  it('reads wrong types field by field, falling back to the empty value', () => {
    const parsed = parseSupporterRecord(
      JSON.stringify({ owned: 'yes', products: 'small', pending: 7 })
    );

    expect(parsed).toEqual({ owned: false, products: [], iconBadge: true, pending: null });
  });

  it('drops unknown product ids and keeps known ones in price order', () => {
    const parsed = parseSupporterRecord(
      JSON.stringify({ owned: true, products: [LARGE, 'musclog_other', SMALL] })
    );

    expect(parsed.products).toEqual([SMALL, LARGE]);
  });

  it('drops a pending purchase with an unknown product or a bad time', () => {
    expect(
      parseSupporterRecord(
        JSON.stringify({ pending: { productId: 'nope', sinceMs: 1, awaitingApproval: false } })
      ).pending
    ).toBeNull();
    expect(
      parseSupporterRecord(
        JSON.stringify({ pending: { productId: SMALL, sinceMs: 'x', awaitingApproval: true } })
      ).pending
    ).toBeNull();
  });

  it('keeps a readable pending purchase, reading awaitingApproval strictly', () => {
    const parsed = parseSupporterRecord(
      JSON.stringify({ pending: { productId: MEDIUM, sinceMs: 5, awaitingApproval: 'true' } })
    );

    expect(parsed.pending).toEqual({ productId: MEDIUM, sinceMs: 5, awaitingApproval: false });
  });
});

describe('applyCustomerInfo', () => {
  const owned: SupporterRecord = {
    owned: true,
    products: [SMALL],
    iconBadge: true,
    pending: null,
  };

  it('never removes ownership or products for an empty answer', () => {
    expect(
      applyCustomerInfo(owned, { activeEntitlementIds: [], allPurchasedProductIdentifiers: [] })
    ).toBe(owned);
  });

  it('ignores an answer without the supporter entitlement, even with purchases listed', () => {
    const info = { activeEntitlementIds: [], allPurchasedProductIdentifiers: [LARGE] };

    expect(applyCustomerInfo(EMPTY_SUPPORTER_RECORD, info)).toBe(EMPTY_SUPPORTER_RECORD);
  });

  it('ignores Musclog Iron alone: only the premium entitlement', () => {
    const info = { activeEntitlementIds: ['premium'], allPurchasedProductIdentifiers: [LARGE] };

    expect(applyCustomerInfo(EMPTY_SUPPORTER_RECORD, info)).toBe(EMPTY_SUPPORTER_RECORD);
  });

  it('adds the shown products and ownership when the entitlement is present', () => {
    const next = applyCustomerInfo(EMPTY_SUPPORTER_RECORD, supporterInfo([LARGE, SMALL]));

    expect(next.owned).toBe(true);
    expect(next.products).toEqual([SMALL, LARGE]);
  });

  it('keeps products already recorded even when the store no longer lists them', () => {
    const next = applyCustomerInfo(owned, supporterInfo([]));

    expect(next.products).toEqual([SMALL]);
    expect(next.owned).toBe(true);
  });

  it('clears a pending purchase only when its own product shows up', () => {
    const pending = { productId: MEDIUM, sinceMs: 1, awaitingApproval: true };
    const withPending = { ...owned, pending };

    expect(applyCustomerInfo(withPending, supporterInfo([SMALL])).pending).toEqual(pending);
    expect(applyCustomerInfo(withPending, supporterInfo([MEDIUM])).pending).toBeNull();
  });

  it('returns the same object when nothing changes', () => {
    expect(applyCustomerInfo(owned, supporterInfo([SMALL]))).toBe(owned);
  });
});

describe('pending expiry', () => {
  const pending = { productId: SMALL as const, sinceMs: 1000, awaitingApproval: false };

  it('is still live one millisecond before 14 days and expired at exactly 14 days', () => {
    expect(SUPPORTER_PENDING_TTL_MS).toBe(14 * 24 * 60 * 60 * 1000);
    expect(isPendingExpired(pending, 1000 + SUPPORTER_PENDING_TTL_MS - 1)).toBe(false);
    expect(isPendingExpired(pending, 1000 + SUPPORTER_PENDING_TTL_MS)).toBe(true);
  });

  it('activePending hides an expired purchase', () => {
    const record = { ...EMPTY_SUPPORTER_RECORD, pending };

    expect(activePending(record, 1000 + SUPPORTER_PENDING_TTL_MS - 1)).toBe(pending);
    expect(activePending(record, 1000 + SUPPORTER_PENDING_TTL_MS)).toBeNull();
    expect(activePending(EMPTY_SUPPORTER_RECORD, 0)).toBeNull();
  });
});

describe('shouldBadgeIcon', () => {
  it('needs both ownership and the icon switch', () => {
    expect(shouldBadgeIcon({ ...EMPTY_SUPPORTER_RECORD, owned: true, iconBadge: true })).toBe(true);
    expect(shouldBadgeIcon({ ...EMPTY_SUPPORTER_RECORD, owned: true, iconBadge: false })).toBe(
      false
    );
    expect(shouldBadgeIcon({ ...EMPTY_SUPPORTER_RECORD, owned: false, iconBadge: true })).toBe(
      false
    );
  });
});
