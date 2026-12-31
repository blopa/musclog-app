import { Platform } from 'react-native';
import type {
  PurchasesOfferings,
  PurchasesPackage,
  StoreProductChangeInfo,
} from 'react-native-purchases';

import { PREMIUM_PRODUCT_IDS } from '@/constants/premiumPlans';
import { SUPPORTER_PRODUCT_IDS, type SupporterProductId } from '@/constants/supporter';
import { reportPremiumFailure } from '@/services/premium/premiumTelemetry';
import { noteCustomerInfo } from '@/services/supporter/supporterStore';
import { RC_ID_PATTERN } from '@/utils/premium/deviceKeyCrypto';
import { summarizeCustomerInfo, summarizePurchase } from '@/utils/premium/harnessResult';
import type { PremiumPlan } from '@/utils/premium/premiumState';

const NOT_CONFIGURED = 'RevenueCat is not configured: call configure first';

/** RevenueCat's store error codes the app tells apart. */
export const STORE_CANCELLED = '1';
export const STORE_NOT_ALLOWED = '3';
export const STORE_NETWORK_ERROR = '10';
export const STORE_ALREADY_PURCHASED = '6';
export const STORE_PAYMENT_PENDING = '20';
export const STORE_OFFLINE_ERROR = '35';

/** The store's two ways of saying the connection failed: nothing Musclog or the person did wrong. */
export function isStoreNetworkError(code: string | undefined): boolean {
  return code === STORE_NETWORK_ERROR || code === STORE_OFFLINE_ERROR;
}

let configuredAppUserId: string | null = null;
let sdkConfigured = false;

export function revenueCatApiKey(): string | null {
  let key: string | undefined;

  if (Platform.OS === 'ios') {
    key = process.env.EXPO_PUBLIC_REVENUECAT_IOS_KEY;
  } else if (Platform.OS === 'android') {
    key = process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_KEY;
  }

  return key ? key : null;
}

export function getConfiguredAppUserId(): string | null {
  return configuredAppUserId;
}

export function purchasesSdk() {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const mod: typeof import('react-native-purchases') = require('react-native-purchases');

  return mod.default;
}

export function requireConfigured(): void {
  if (!sdkConfigured || configuredAppUserId === null) {
    throw new Error(NOT_CONFIGURED);
  }
}

export function storeErrorCodeOf(e: unknown): string | undefined {
  const code = (e as { code?: unknown } | null)?.code;

  return code === undefined || code === null ? undefined : String(code);
}

/** Without Google Play's base plan. */
function subscriptionIdOf(storeProductId: string): string {
  return storeProductId.split(':')[0];
}

/**
 * The package that sells a plan, by its store product: Iron is the offering's monthly package and
 * Musclog Cloud a custom one. A monthly package with an unknown product still sells Iron.
 */
export function findPlanPackage(
  offerings: PurchasesOfferings,
  plan: PremiumPlan
): PurchasesPackage | null {
  const current = offerings.current;
  const packages = [
    ...(current?.monthly ? [current.monthly] : []),
    ...(current?.availablePackages ?? []),
    ...Object.values(offerings.all ?? {}).flatMap((offering) => offering.availablePackages),
  ];
  const productOf = (pkg: PurchasesPackage) => subscriptionIdOf(pkg.product.identifier);
  const sold = packages.find((pkg) => productOf(pkg) === PREMIUM_PRODUCT_IDS[plan]);

  if (sold || plan === 'cloud') {
    return sold ?? null;
  }

  return (
    packages.find(
      (pkg) =>
        (pkg === current?.monthly || pkg.packageType === 'MONTHLY') &&
        productOf(pkg) !== PREMIUM_PRODUCT_IDS.cloud
    ) ?? null
  );
}

type ConfigureResult = {
  appUserID: string;
  alreadyConfigured: boolean;
  matchesRequested: boolean;
};

let configureQueue: Promise<unknown> = Promise.resolve();

export function configureRevenueCat(rcId: string): Promise<ConfigureResult> {
  const run = configureQueue.then(() => configureOnce(rcId));

  configureQueue = run.catch(() => undefined);

  return run;
}

async function configureOnce(rcId: string): Promise<ConfigureResult> {
  if (!rcId || !RC_ID_PATTERN.test(rcId)) {
    throw new Error('RevenueCat id must match mlg1_ followed by 64 hex characters');
  }

  const apiKey = revenueCatApiKey();

  if (!apiKey) {
    throw new Error('RevenueCat API key is missing for this platform');
  }

  const Purchases = purchasesSdk();

  if (sdkConfigured) {
    const current = await Purchases.getAppUserID();

    return { appUserID: current, alreadyConfigured: true, matchesRequested: current === rcId };
  }

  try {
    const {
      LOG_LEVEL,
      // eslint-disable-next-line @typescript-eslint/no-require-imports
    }: typeof import('react-native-purchases') = require('react-native-purchases');

    // DEBUG prints the SDK's requests, including the app user id, to the device log. That is for
    // development only: a release build reports errors and nothing else.
    const level = __DEV__ ? LOG_LEVEL?.DEBUG : LOG_LEVEL?.ERROR;

    if (level) {
      await Purchases.setLogLevel(level);
    }
  } catch {}

  Purchases.configure({ apiKey, appUserID: rcId });
  sdkConfigured = true;
  configuredAppUserId = rcId;

  try {
    Purchases.addCustomerInfoUpdateListener((info) => {
      void noteCustomerInfo(summarizeCustomerInfo(info));
    });
  } catch {}

  return { appUserID: rcId, alreadyConfigured: false, matchesRequested: true };
}

export async function ensureRevenueCatIdentity(rcId: string): Promise<void> {
  const { matchesRequested } = await configureRevenueCat(rcId);

  if (!matchesRequested) {
    await logInTo(rcId);
  }
}

/**
 * Google Play sells the two plans as two subscriptions, so a change has to name the one it replaces
 * or the person pays for both. The App Store does this itself inside one subscription group.
 * A bigger plan starts at once; a smaller one when the paid period ends.
 */
async function planChangeInfo(plan: PremiumPlan): Promise<StoreProductChangeInfo | null> {
  if (Platform.OS !== 'android') {
    return null;
  }

  const other: PremiumPlan = plan === 'iron' ? 'cloud' : 'iron';
  const { activeSubscriptions } = await purchasesSdk().getCustomerInfo();
  const held = activeSubscriptions.map(subscriptionIdOf);

  if (!held.includes(PREMIUM_PRODUCT_IDS[other])) {
    return null;
  }

  const {
    STORE_REPLACEMENT_MODE,
    // eslint-disable-next-line @typescript-eslint/no-require-imports
  }: typeof import('react-native-purchases') = require('react-native-purchases');

  return {
    oldProductIdentifier: PREMIUM_PRODUCT_IDS[other],
    replacementMode:
      plan === 'iron' ? STORE_REPLACEMENT_MODE.CHARGE_FULL_PRICE : STORE_REPLACEMENT_MODE.DEFERRED,
  };
}

export async function buyPlan(plan: PremiumPlan): Promise<ReturnType<typeof summarizePurchase>> {
  requireConfigured();

  const Purchases = purchasesSdk();
  const offerings = await Purchases.getOfferings();
  const pkg = findPlanPackage(offerings, plan);

  if (!pkg) {
    const found = Object.values(offerings.all ?? {})
      .map(
        (o) =>
          `${o.identifier}: [${o.availablePackages.map((p) => `${p.identifier}/${p.packageType}`).join(', ')}]`
      )
      .join('; ');

    throw new Error(`No ${plan} package found. Offerings: ${found || 'none'}`);
  }

  const change = await planChangeInfo(plan);

  return summarizePurchase(
    change
      ? await Purchases.purchasePackage(pkg, null, change)
      : await Purchases.purchasePackage(pkg)
  );
}

export async function restorePurchases(): Promise<ReturnType<typeof summarizeCustomerInfo>> {
  requireConfigured();

  const Purchases = purchasesSdk();

  return summarizeCustomerInfo(await Purchases.restorePurchases());
}

export async function logInTo(
  appUserId: string
): Promise<{ created: boolean; customerInfo: ReturnType<typeof summarizeCustomerInfo> }> {
  requireConfigured();

  const id = appUserId.trim();

  if (!id) {
    throw new Error('App user id is empty');
  }

  const Purchases = purchasesSdk();
  const result = await Purchases.logIn(id);

  configuredAppUserId = id;

  return { created: result.created, customerInfo: summarizeCustomerInfo(result.customerInfo) };
}

export const PRICE_LOOKUP_TIMEOUT_MS = 15_000;

function withStoreTimeout<T>(work: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timedOut = new Promise<never>((_, reject) => {
    timer = setTimeout(
      () => reject(Object.assign(new Error('store timed out'), { code: STORE_NETWORK_ERROR })),
      ms
    );
  });

  return Promise.race([work, timedOut]).finally(() => clearTimeout(timer));
}

export type PlanPrices = Record<PremiumPlan, string | null>;

export async function getPlanPrices(rcId: string): Promise<PlanPrices> {
  try {
    const offerings = await withStoreTimeout(
      (async () => {
        await ensureRevenueCatIdentity(rcId);

        return purchasesSdk().getOfferings();
      })(),
      PRICE_LOOKUP_TIMEOUT_MS
    );
    const priceOf = (plan: PremiumPlan) =>
      findPlanPackage(offerings, plan)?.product.priceString ?? null;

    return { iron: priceOf('iron'), cloud: priceOf('cloud') };
  } catch (e) {
    const code = storeErrorCodeOf(e);

    reportPremiumFailure('price', isStoreNetworkError(code) ? 'network' : 'unknown', {
      storeErrorCode: code ?? 'none',
    });

    return { iron: null, cloud: null };
  }
}

export type SupporterOffer = { productId: SupporterProductId; priceString: string };

async function fetchSupporterStoreProducts(ids: readonly SupporterProductId[]) {
  const {
    PRODUCT_CATEGORY,
    // eslint-disable-next-line @typescript-eslint/no-require-imports
  }: typeof import('react-native-purchases') = require('react-native-purchases');

  // One-time products: without the category Android looks for subscriptions and finds nothing.
  return purchasesSdk().getProducts([...ids], PRODUCT_CATEGORY.NON_SUBSCRIPTION);
}

export async function getSupporterOffers(): Promise<SupporterOffer[]> {
  requireConfigured();

  const products = await withStoreTimeout(
    fetchSupporterStoreProducts(SUPPORTER_PRODUCT_IDS),
    PRICE_LOOKUP_TIMEOUT_MS
  );

  return SUPPORTER_PRODUCT_IDS.flatMap((productId) => {
    const found = products.find((product) => product.identifier === productId);

    return found ? [{ productId, priceString: found.priceString }] : [];
  });
}

export async function buySupporterProduct(
  productId: SupporterProductId,
  beforeSheet: () => Promise<unknown>
): Promise<ReturnType<typeof summarizePurchase> | null> {
  requireConfigured();

  const products = await withStoreTimeout(
    fetchSupporterStoreProducts([productId]),
    PRICE_LOOKUP_TIMEOUT_MS
  );
  const product = products.find((candidate) => candidate.identifier === productId);

  if (!product) {
    return null;
  }

  await beforeSheet();

  return summarizePurchase(await purchasesSdk().purchaseStoreProduct(product));
}

export async function getFreshCustomerInfo(): Promise<ReturnType<typeof summarizeCustomerInfo>> {
  requireConfigured();

  const Purchases = purchasesSdk();

  return summarizeCustomerInfo(
    await withStoreTimeout(
      (async () => {
        await Purchases.invalidateCustomerInfoCache();

        return Purchases.getCustomerInfo();
      })(),
      PRICE_LOOKUP_TIMEOUT_MS
    )
  );
}
