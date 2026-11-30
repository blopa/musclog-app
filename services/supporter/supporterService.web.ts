// Web sells nothing: every call reports it, nothing touches a store or the network.
import type { SupporterProductId } from '@/constants/supporter';
import type { SupporterOffer } from '@/services/premium/revenueCat';
import type { SupporterFailure } from '@/utils/supporter/supporterReport';

export type SupporterResult = { ok: true } | { ok: false; failure: SupporterFailure };

export type SupporterOffersResult =
  { ok: true; offers: SupporterOffer[] } | { ok: false; failure: SupporterFailure };

const unavailable = () =>
  Promise.resolve({ ok: false as const, failure: 'not_available' as const });

export function loadSupporterOffers(_options: {
  selling: boolean;
}): Promise<SupporterOffersResult> {
  return unavailable();
}

export function restoreSupporter(): Promise<SupporterResult> {
  return unavailable();
}

export function purchaseSupporter(_productId: SupporterProductId): Promise<SupporterResult> {
  return unavailable();
}

export async function checkPendingSupporter(): Promise<void> {}
