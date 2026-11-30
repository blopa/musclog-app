import { Platform } from 'react-native';
import type { PurchasesOfferings, PurchasesPackage } from 'react-native-purchases';

import { SUPPORTER_PRODUCT_IDS, type SupporterProductId } from '@/constants/supporter';
import { reportPremiumFailure } from '@/services/premium/premiumTelemetry';
import { noteCustomerInfo } from '@/services/supporter/supporterStore';
import { RC_ID_PATTERN } from '@/utils/premium/deviceKeyCrypto';
import { summarizeCustomerInfo, summarizePurchase } from '@/utils/premium/harnessResult';

// The SDK is imported lazily, inside the functions, so it can never initialise at boot.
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
  // Inline require keeps the SDK lazy under Metro and Jest alike.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const mod: typeof import('react-native-purchases') = require('react-native-purchases');

  return mod.default;
}

export function requireConfigured(): void {
  if (!sdkConfigured || configuredAppUserId === null) {
    throw new Error(NOT_CONFIGURED);
  }
}

/** The store error code of a thrown RevenueCat error, or `undefined` when it carries none. */
export function storeErrorCodeOf(e: unknown): string | undefined {
  const code = (e as { code?: unknown } | null)?.code;

  return code === undefined || code === null ? undefined : String(code);
}

/** The monthly package: the current offering's, else the first MONTHLY package of any offering. */
export function findMonthlyPackage(offerings: PurchasesOfferings): PurchasesPackage | null {
  const current = offerings.current?.monthly ?? null;

  if (current) {
    return current;
  }

  for (const offering of Object.values(offerings.all ?? {})) {
    const pkg = offering.availablePackages.find((p) => p.packageType === 'MONTHLY');

    if (pkg) {
      return pkg;
    }
  }

  return null;
}

type ConfigureResult = {
  appUserID: string;
  alreadyConfigured: boolean;
  matchesRequested: boolean;
};

// Musclog Iron and the supporter purchases can both ask at once, and configuring has an `await`
// between the check and the `configure` call: calls run one after another, so only one configures.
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
  } catch {
    // log level is best effort
  }

  Purchases.configure({ apiKey, appUserID: rcId });
  sdkConfigured = true;
  configuredAppUserId = rcId;

  try {
    // A purchase approved or restored in the background reaches the supporter record this way.
    Purchases.addCustomerInfoUpdateListener((info) => {
      void noteCustomerInfo(summarizeCustomerInfo(info));
    });
  } catch {
    // Best effort: every purchase, restore and supporter screen records what it sees anyway.
  }

  return { appUserID: rcId, alreadyConfigured: false, matchesRequested: true };
}

/**
 * Makes RevenueCat act as `rcId`. Configures it first; when it was already configured under another
 * id (an earlier `logInTo` failed and was swallowed), logs in to `rcId`. A failure throws.
 */
export async function ensureRevenueCatIdentity(rcId: string): Promise<void> {
  const { matchesRequested } = await configureRevenueCat(rcId);

  if (!matchesRequested) {
    await logInTo(rcId);
  }
}

export async function buyMonthly(): Promise<ReturnType<typeof summarizePurchase>> {
  requireConfigured();

  const Purchases = purchasesSdk();
  const offerings = await Purchases.getOfferings();
  const pkg = findMonthlyPackage(offerings);

  if (!pkg) {
    const found = Object.values(offerings.all ?? {})
      .map(
        (o) =>
          `${o.identifier}: [${o.availablePackages.map((p) => `${p.identifier}/${p.packageType}`).join(', ')}]`
      )
      .join('; ');

    throw new Error(`No monthly package found. Offerings: ${found || 'none'}`);
  }

  return summarizePurchase(await Purchases.purchasePackage(pkg));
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

/**
 * The localized price of the monthly package, for the subscribe button. Configures the SDK under
 * the given key-derived id first (never anonymous); any failure is null, never a thrown error.
 */
/** How long the paywall waits for the store's price before it shows the screen without one. */
export const PRICE_LOOKUP_TIMEOUT_MS = 15_000;

/** Rejects with RevenueCat's network code when `work` takes longer than `ms`. */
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

export async function getMonthlyPriceString(rcId: string): Promise<string | null> {
  try {
    // The whole Premium overview waits for this: a store that never answers must not leave the
    // screen on "Checking…" forever. A timeout reads as a dropped connection (not reported).
    const pkg = await withStoreTimeout(
      (async () => {
        await ensureRevenueCatIdentity(rcId);

        return findMonthlyPackage(await purchasesSdk().getOfferings());
      })(),
      PRICE_LOOKUP_TIMEOUT_MS
    );

    return pkg?.product.priceString ?? null;
  } catch (e) {
    const code = storeErrorCodeOf(e);

    // A dropped connection is not a fault: no subscribe price is shown and the next open retries,
    // so it is not reported.
    reportPremiumFailure('price', isStoreNetworkError(code) ? 'network' : 'unknown', {
      storeErrorCode: code ?? 'none',
    });

    return null;
  }
}

/** One supporter amount as the store sells it: the price string is the store's own. */
export type SupporterOffer = { productId: SupporterProductId; priceString: string };

async function fetchSupporterStoreProducts(ids: readonly SupporterProductId[]) {
  const {
    PRODUCT_CATEGORY,
    // eslint-disable-next-line @typescript-eslint/no-require-imports
  }: typeof import('react-native-purchases') = require('react-native-purchases');

  // One-time products: without the category Android looks for subscriptions and finds nothing.
  return purchasesSdk().getProducts([...ids], PRODUCT_CATEGORY.NON_SUBSCRIPTION);
}

/**
 * The supporter amounts the store offers, smallest first, with its prices. Configures nothing: call
 * `ensureRevenueCatIdentity` first. A store that never answers reads as a dropped connection.
 */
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

/**
 * Opens the store's purchase sheet for one amount. Resolves null when the store does not sell it.
 * `beforeSheet` runs once the product is found, right before the store takes over.
 */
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

  // The purchase itself has no timeout: the person may take as long as they like on the sheet.
  return summarizePurchase(await purchasesSdk().purchaseStoreProduct(product));
}

/** What RevenueCat knows about this id now, asking its server instead of the SDK's cache. */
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
