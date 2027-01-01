import * as fs from 'fs';
import * as path from 'path';

const RC_ID = `mlg1_${'a'.repeat(64)}`;

const purchases = {
  configure: jest.fn(),
  setLogLevel: jest.fn(async () => undefined),
  getAppUserID: jest.fn(async () => RC_ID),
  getOfferings: jest.fn(),
  purchasePackage: jest.fn(),
  restorePurchases: jest.fn(),
  syncPurchases: jest.fn(),
  logIn: jest.fn(),
  getCustomerInfo: jest.fn(),
  invalidateCustomerInfoCache: jest.fn(async () => undefined),
  addCustomerInfoUpdateListener: jest.fn(),
  getProducts: jest.fn(),
  purchaseStoreProduct: jest.fn(),
};
const mockFactory = jest.fn(() => ({
  __esModule: true,
  default: purchases,
  LOG_LEVEL: { DEBUG: 'DEBUG', ERROR: 'ERROR' },
  PRODUCT_CATEGORY: { NON_SUBSCRIPTION: 'NON_SUBSCRIPTION' },
  STORE_REPLACEMENT_MODE: { CHARGE_FULL_PRICE: 'full', DEFERRED: 'deferred' },
}));

jest.mock('react-native-purchases', () => mockFactory());

jest.mock('@/services/premium/premiumTelemetry', () => ({
  reportPremiumFailure: jest.fn(),
}));

jest.mock('@/services/supporter/supporterStore', () => ({
  noteCustomerInfo: jest.fn(async () => false),
}));

const platform = { OS: 'ios' };

jest.mock('react-native', () => ({ Platform: platform }));

type Harness = typeof import('../revenueCat');

function pack(identifier: string, priceString: string, packageType = 'MONTHLY') {
  return { identifier, packageType, product: { identifier, priceString } };
}

function load(): Harness {
  let mod!: Harness;

  jest.isolateModules(() => {
    mod = require('../revenueCat');
  });

  return mod;
}

beforeEach(() => {
  jest.clearAllMocks();
  platform.OS = 'ios';
  process.env.EXPO_PUBLIC_REVENUECAT_IOS_KEY = 'ios-key';
  process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_KEY = 'android-key';
});

describe('revenueCat', () => {
  it('does not touch the SDK on import', () => {
    load();

    expect(mockFactory).not.toHaveBeenCalled();
    expect(purchases.configure).not.toHaveBeenCalled();
  });

  it('reads the API key per platform', () => {
    const h = load();

    expect(h.revenueCatApiKey()).toBe('ios-key');
    platform.OS = 'android';
    expect(h.revenueCatApiKey()).toBe('android-key');
    platform.OS = 'web';
    expect(h.revenueCatApiKey()).toBeNull();
    platform.OS = 'ios';
    process.env.EXPO_PUBLIC_REVENUECAT_IOS_KEY = '';
    expect(h.revenueCatApiKey()).toBeNull();
  });

  it('refuses a bad id or a missing key without configuring', async () => {
    const h = load();

    await expect(h.configureRevenueCat('')).rejects.toThrow();
    await expect(h.configureRevenueCat('anon')).rejects.toThrow();
    process.env.EXPO_PUBLIC_REVENUECAT_IOS_KEY = '';
    await expect(h.configureRevenueCat(RC_ID)).rejects.toThrow(/key/);
    expect(purchases.configure).not.toHaveBeenCalled();
  });

  it('configures once with the appUserID', async () => {
    const h = load();

    await h.configureRevenueCat(RC_ID);
    const second = await h.configureRevenueCat(RC_ID);

    expect(purchases.configure).toHaveBeenCalledTimes(1);
    expect(purchases.configure).toHaveBeenCalledWith({ apiKey: 'ios-key', appUserID: RC_ID });
    expect(second.alreadyConfigured).toBe(true);
    expect(second.matchesRequested).toBe(true);
    expect(h.getConfiguredAppUserId()).toBe(RC_ID);
  });

  it('logs at DEBUG only in development and at ERROR in a release build', async () => {
    const globals = globalThis as { __DEV__?: boolean };
    const original = globals.__DEV__;

    try {
      globals.__DEV__ = false;
      await load().configureRevenueCat(RC_ID);
      expect(purchases.setLogLevel).toHaveBeenLastCalledWith('ERROR');

      globals.__DEV__ = true;
      await load().configureRevenueCat(RC_ID);
      expect(purchases.setLogLevel).toHaveBeenLastCalledWith('DEBUG');
    } finally {
      globals.__DEV__ = original;
    }
  });

  it('ensureRevenueCatIdentity logs in when the SDK was configured under another id', async () => {
    const h = load();
    const OTHER = `mlg1_${'b'.repeat(64)}`;

    await h.configureRevenueCat(OTHER);
    purchases.getAppUserID.mockResolvedValueOnce(OTHER);
    purchases.logIn.mockResolvedValue({ created: false, customerInfo: {} });

    await h.ensureRevenueCatIdentity(RC_ID);

    expect(purchases.logIn).toHaveBeenCalledWith(RC_ID);
    expect(h.getConfiguredAppUserId()).toBe(RC_ID);
  });

  it('ensureRevenueCatIdentity does not log in when the id already matches', async () => {
    const h = load();

    await h.configureRevenueCat(RC_ID);
    purchases.logIn.mockClear();
    await h.ensureRevenueCatIdentity(RC_ID);

    expect(purchases.logIn).not.toHaveBeenCalled();
  });

  it('ensureRevenueCatIdentity lets a failed log-in throw', async () => {
    const h = load();
    const OTHER = `mlg1_${'b'.repeat(64)}`;

    await h.configureRevenueCat(OTHER);
    purchases.getAppUserID.mockResolvedValueOnce(OTHER);
    purchases.logIn.mockRejectedValueOnce(new Error('offline'));

    await expect(h.ensureRevenueCatIdentity(RC_ID)).rejects.toThrow('offline');
  });

  it('buyPlan refuses before configure and picks current.monthly for Iron', async () => {
    const h = load();

    await expect(h.buyPlan('iron')).rejects.toThrow(/not configured/);
    expect(purchases.getOfferings).not.toHaveBeenCalled();

    const monthly = {
      identifier: '$rc_monthly',
      packageType: 'MONTHLY',
      product: { identifier: 'musclog_premium_monthly' },
    };

    purchases.getOfferings.mockResolvedValue({
      current: { monthly, availablePackages: [] },
      all: {},
    });
    purchases.purchasePackage.mockResolvedValue({
      productIdentifier: 'p',
      transaction: { transactionIdentifier: 'tx' },
      customerInfo: {},
    });
    await h.configureRevenueCat(RC_ID);
    const result = await h.buyPlan('iron');

    expect(purchases.purchasePackage).toHaveBeenCalledWith(monthly);
    expect(result.transactionIdentifier).toBe('tx');
  });

  it('logInTo passes any trimmed id through and tracks it', async () => {
    const h = load();

    purchases.logIn.mockResolvedValue({ created: false, customerInfo: {} });
    await expect(h.logInTo('x')).rejects.toThrow(/not configured/);
    await h.configureRevenueCat(RC_ID);
    const out = await h.logInTo('  $RCAnonymousID:abc  ');

    expect(purchases.logIn).toHaveBeenCalledWith('$RCAnonymousID:abc');
    expect(out.created).toBe(false);
    expect(h.getConfiguredAppUserId()).toBe('$RCAnonymousID:abc');
  });

  it('getPlanPrices configures under the id and reads both prices', async () => {
    const h = load();
    const iron = pack('musclog_premium_monthly', '€4.99');
    const cloud = pack('musclog_cloud_monthly:monthly', '€2.99');

    purchases.getOfferings.mockResolvedValue({
      current: { monthly: iron, availablePackages: [cloud, iron] },
      all: {},
    });
    await expect(h.getPlanPrices(RC_ID)).resolves.toEqual({ iron: '€4.99', cloud: '€2.99' });
    expect(purchases.configure).toHaveBeenCalledWith({ apiKey: 'ios-key', appUserID: RC_ID });
  });

  it('falls back to a MONTHLY package in any offering for Iron, never for Cloud', async () => {
    const h = load();
    const found = pack('some_new_id', '$3.49');

    purchases.getOfferings.mockResolvedValue({
      current: null,
      all: {
        other: {
          availablePackages: [pack('yearly', '$30', 'ANNUAL'), found],
        },
      },
    });
    await expect(h.getPlanPrices(RC_ID)).resolves.toEqual({ iron: '$3.49', cloud: null });
  });

  it('never takes the Cloud package for Iron', async () => {
    const h = load();

    purchases.getOfferings.mockResolvedValue({
      current: {
        monthly: pack('musclog_cloud_monthly', '€2.99'),
        availablePackages: [],
      },
      all: {},
    });
    await expect(h.getPlanPrices(RC_ID)).resolves.toEqual({ iron: null, cloud: '€2.99' });
  });

  it('getPlanPrices is empty, never a throw, for an anonymous id or no package', async () => {
    const h = load();
    const none = { iron: null, cloud: null };

    await expect(h.getPlanPrices('anon')).resolves.toEqual(none);
    expect(purchases.configure).not.toHaveBeenCalled();
    purchases.getOfferings.mockResolvedValue({ current: null, all: {} });
    await expect(h.getPlanPrices(RC_ID)).resolves.toEqual(none);
    purchases.getOfferings.mockRejectedValue(new Error('offline'));
    await expect(h.getPlanPrices(RC_ID)).resolves.toEqual(none);
  });

  it('getPlanPrices hands the store code to the report, which decides what is not reported', async () => {
    let report!: jest.Mock;
    let h!: Harness;

    jest.isolateModules(() => {
      h = require('../revenueCat');
      report = require('@/services/premium/premiumTelemetry').reportPremiumFailure;
    });
    purchases.getOfferings.mockRejectedValue(Object.assign(new Error('backend'), { code: 16 }));
    await h.getPlanPrices(RC_ID);
    expect(report).toHaveBeenCalledWith('price', 'unknown', { storeErrorCode: '16' });

    purchases.getOfferings.mockRejectedValue(Object.assign(new Error('store'), { code: 2 }));
    await h.getPlanPrices(RC_ID);
    expect(report).toHaveBeenCalledWith('price', 'unknown', { storeErrorCode: '2' });
  });

  it('getPlanPrices gives up after PRICE_LOOKUP_TIMEOUT_MS when the store never answers', async () => {
    jest.useFakeTimers();

    try {
      const h = load();

      purchases.getOfferings.mockReturnValue(new Promise(() => undefined));
      const pending = h.getPlanPrices(RC_ID);

      await jest.advanceTimersByTimeAsync(h.PRICE_LOOKUP_TIMEOUT_MS);
      await expect(pending).resolves.toEqual({ iron: null, cloud: null });
    } finally {
      jest.useRealTimers();
    }
  });

  describe('changing between the plans', () => {
    const iron = pack('musclog_premium_monthly', '€4.99');
    const cloud = pack('musclog_cloud_monthly', '€2.99');

    async function buy(plan: 'iron' | 'cloud', held: string[]) {
      purchases.getOfferings.mockResolvedValue({
        current: { monthly: iron, availablePackages: [iron, cloud] },
        all: {},
      });
      purchases.getCustomerInfo.mockResolvedValue({ activeSubscriptions: held });
      purchases.purchasePackage.mockResolvedValue({ customerInfo: {} });
      const h = load();

      await h.configureRevenueCat(RC_ID);
      await h.buyPlan(plan);
    }

    it('names the replaced plan on Android, so nobody pays for both', async () => {
      platform.OS = 'android';

      await buy('iron', ['musclog_cloud_monthly:monthly']);
      expect(purchases.purchasePackage).toHaveBeenLastCalledWith(iron, null, {
        oldProductIdentifier: 'musclog_cloud_monthly',
        replacementMode: 'full',
      });

      await buy('cloud', ['musclog_premium_monthly:monthly']);
      expect(purchases.purchasePackage).toHaveBeenLastCalledWith(cloud, null, {
        oldProductIdentifier: 'musclog_premium_monthly',
        replacementMode: 'deferred',
      });
    });

    it('buys plainly on Android with no other plan to replace', async () => {
      platform.OS = 'android';

      await buy('cloud', []);

      expect(purchases.purchasePackage).toHaveBeenLastCalledWith(cloud);
    });

    it('leaves the change to the App Store, which has both in one group', async () => {
      await buy('iron', ['musclog_cloud_monthly']);

      expect(purchases.purchasePackage).toHaveBeenLastCalledWith(iron);
      expect(purchases.getCustomerInfo).not.toHaveBeenCalled();
    });
  });

  it('tells a dropped connection from a store fault', () => {
    const h = load();

    expect(['10', '35'].map(h.isStoreNetworkError)).toEqual([true, true]);
    expect(['2', '16', undefined].map(h.isStoreNetworkError)).toEqual([false, false, false]);
  });

  it('has no logOut path', () => {
    const src = fs.readFileSync(path.join(__dirname, '..', 'revenueCat.ts'), 'utf8');

    expect(src).not.toContain('logOut');
  });
});

describe('configuring RevenueCat once', () => {
  it('two concurrent configure calls configure the SDK exactly once', async () => {
    const h = load();

    const [first, second] = await Promise.all([
      h.configureRevenueCat(RC_ID),
      h.configureRevenueCat(RC_ID),
    ]);

    expect(purchases.configure).toHaveBeenCalledTimes(1);
    expect(first.alreadyConfigured).toBe(false);
    expect(second.alreadyConfigured).toBe(true);
  });

  it('registers a customer info listener that records support', async () => {
    const { noteCustomerInfo } = jest.requireMock('@/services/supporter/supporterStore') as {
      noteCustomerInfo: jest.Mock;
    };
    const h = load();

    await h.configureRevenueCat(RC_ID);

    expect(purchases.addCustomerInfoUpdateListener).toHaveBeenCalledTimes(1);
    const listener = purchases.addCustomerInfoUpdateListener.mock.calls[0][0] as (
      info: unknown
    ) => void;
    listener({
      entitlements: { active: { supporter: {} } },
      allPurchasedProductIdentifiers: ['musclog_supporter_small'],
    });

    expect(noteCustomerInfo).toHaveBeenCalledWith(
      expect.objectContaining({
        activeEntitlementIds: ['supporter'],
        allPurchasedProductIdentifiers: ['musclog_supporter_small'],
      })
    );
  });
});

describe('supporter store products', () => {
  it('asks for the non-subscription products and returns them smallest first', async () => {
    purchases.getProducts.mockResolvedValueOnce([
      { identifier: 'musclog_supporter_large', priceString: '$9' },
      { identifier: 'musclog_supporter_small', priceString: '$1' },
      { identifier: 'musclog_supporter_medium', priceString: '$3' },
    ]);

    const offers = await load()
      .getSupporterOffers()
      .catch((e: Error) => e);

    expect(offers).toBeInstanceOf(Error);
    expect(purchases.getProducts).not.toHaveBeenCalled();

    const h = load();
    await h.configureRevenueCat(RC_ID);
    const ordered = await h.getSupporterOffers();

    expect(purchases.getProducts).toHaveBeenCalledWith(
      ['musclog_supporter_small', 'musclog_supporter_medium', 'musclog_supporter_large'],
      'NON_SUBSCRIPTION'
    );
    expect(ordered).toEqual([
      { productId: 'musclog_supporter_small', priceString: '$1' },
      { productId: 'musclog_supporter_medium', priceString: '$3' },
      { productId: 'musclog_supporter_large', priceString: '$9' },
    ]);
  });

  it('calls beforeSheet before the store sheet opens', async () => {
    const order: string[] = [];
    purchases.getProducts.mockResolvedValueOnce([
      { identifier: 'musclog_supporter_small', priceString: '$1' },
    ]);
    purchases.purchaseStoreProduct.mockImplementationOnce(async () => {
      order.push('sheet');

      return { productIdentifier: 'musclog_supporter_small', customerInfo: {} };
    });

    const h = load();
    await h.configureRevenueCat(RC_ID);
    await h.buySupporterProduct('musclog_supporter_small', async () => {
      order.push('beforeSheet');
    });

    expect(order).toEqual(['beforeSheet', 'sheet']);
  });

  it('returns null and never calls beforeSheet when the store does not sell the product', async () => {
    purchases.getProducts.mockResolvedValueOnce([]);
    const beforeSheet = jest.fn(async () => undefined);

    const h = load();
    await h.configureRevenueCat(RC_ID);

    await expect(h.buySupporterProduct('musclog_supporter_large', beforeSheet)).resolves.toBeNull();
    expect(beforeSheet).not.toHaveBeenCalled();
    expect(purchases.purchaseStoreProduct).not.toHaveBeenCalled();
  });
});
