import type { PurchasesOfferings, PurchasesPackage } from 'react-native-purchases';

import type { SupporterProductId } from '@/constants/supporter';
import type { PremiumPlan } from '@/utils/premium/premiumState';

const UNAVAILABLE = 'RevenueCat is not available on web';

export const STORE_CANCELLED = '1';
export const STORE_NOT_ALLOWED = '3';
export const STORE_NETWORK_ERROR = '10';
export const STORE_ALREADY_PURCHASED = '6';
export const STORE_PAYMENT_PENDING = '20';
export const STORE_OFFLINE_ERROR = '35';

export function isStoreNetworkError(code: string | undefined): boolean {
  return code === STORE_NETWORK_ERROR || code === STORE_OFFLINE_ERROR;
}

export const PRICE_LOOKUP_TIMEOUT_MS = 15_000;

export function revenueCatApiKey(): string | null {
  return null;
}

export function getConfiguredAppUserId(): string | null {
  return null;
}

export function purchasesSdk(): never {
  throw new Error(UNAVAILABLE);
}

export function requireConfigured(): void {
  throw new Error(UNAVAILABLE);
}

export function storeErrorCodeOf(e: unknown): string | undefined {
  const code = (e as { code?: unknown } | null)?.code;

  return code === undefined || code === null ? undefined : String(code);
}

export function findPlanPackage(
  _offerings: PurchasesOfferings,
  _plan: PremiumPlan
): PurchasesPackage | null {
  return null;
}

export async function configureRevenueCat(
  _rcId: string
): Promise<{ appUserID: string; alreadyConfigured: boolean; matchesRequested: boolean }> {
  throw new Error(UNAVAILABLE);
}

export async function ensureRevenueCatIdentity(_rcId: string): Promise<void> {
  throw new Error(UNAVAILABLE);
}

export async function buyPlan(_plan: PremiumPlan): Promise<never> {
  throw new Error(UNAVAILABLE);
}

export async function restorePurchases(): Promise<never> {
  throw new Error(UNAVAILABLE);
}

export async function logInTo(_appUserId: string): Promise<never> {
  throw new Error(UNAVAILABLE);
}

export type PlanPrices = Record<PremiumPlan, string | null>;

export async function getPlanPrices(_rcId: string): Promise<PlanPrices> {
  return { iron: null, cloud: null };
}

export type SupporterOffer = { productId: SupporterProductId; priceString: string };

export async function getSupporterOffers(): Promise<SupporterOffer[]> {
  throw new Error(UNAVAILABLE);
}

export async function buySupporterProduct(
  _productId: SupporterProductId,
  _beforeSheet: () => Promise<unknown>
): Promise<never> {
  throw new Error(UNAVAILABLE);
}

export async function getFreshCustomerInfo(): Promise<never> {
  throw new Error(UNAVAILABLE);
}
