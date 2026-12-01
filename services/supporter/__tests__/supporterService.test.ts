import AsyncStorage from '@react-native-async-storage/async-storage';

import { SUPPORTER_DEVICE_STATE } from '@/constants/misc';
import {
  getOrCreateDeviceKey,
  loadDeviceKeyInfo,
  resetDeviceKey,
} from '@/services/premium/deviceKeyStore';
import {
  buySupporterProduct,
  ensureRevenueCatIdentity,
  getFreshCustomerInfo,
  getSupporterOffers,
  restorePurchases,
  revenueCatApiKey,
  storeErrorCodeOf,
} from '@/services/premium/revenueCat';
import {
  checkPendingSupporter,
  loadSupporterOffers,
  purchaseSupporter,
  restoreSupporter,
} from '@/services/supporter/supporterService';
import * as web from '@/services/supporter/supporterService.web';
import { resetSupporterStore } from '@/services/supporter/supporterStore';
import { captureMessage } from '@/utils/sentry';

jest.mock('@/services/premium/deviceKeyStore', () => ({
  getOrCreateDeviceKey: jest.fn(),
  loadDeviceKeyInfo: jest.fn(),
  resetDeviceKey: jest.fn(),
}));

jest.mock('@/services/premium/revenueCat', () => ({
  buySupporterProduct: jest.fn(),
  ensureRevenueCatIdentity: jest.fn(),
  getFreshCustomerInfo: jest.fn(),
  getSupporterOffers: jest.fn(),
  isStoreNetworkError: (code: string | undefined) => code === '10' || code === '35',
  restorePurchases: jest.fn(),
  revenueCatApiKey: jest.fn(),
  STORE_ALREADY_PURCHASED: '6',
  STORE_BACKEND_ERROR: '16',
  STORE_CANCELLED: '1',
  STORE_NOT_ALLOWED: '3',
  STORE_PAYMENT_PENDING: '20',
  STORE_PROBLEM_ERROR: '2',
  storeErrorCodeOf: jest.fn(),
}));

jest.mock('@/utils/sentry', () => ({ captureMessage: jest.fn(async () => undefined) }));

const rc = jest.mocked({
  buySupporterProduct,
  ensureRevenueCatIdentity,
  getFreshCustomerInfo,
  getSupporterOffers,
  restorePurchases,
  revenueCatApiKey,
  storeErrorCodeOf,
});
const keys = jest.mocked({ getOrCreateDeviceKey, loadDeviceKeyInfo, resetDeviceKey });
const sentry = jest.mocked(captureMessage);

const RC_ID = `mlg1_${'c'.repeat(64)}`;
const SMALL = 'musclog_supporter_small';
const LARGE = 'musclog_supporter_large';
const supporterInfo = {
  activeEntitlementIds: ['supporter'],
  allPurchasedProductIdentifiers: [SMALL],
};
const emptyInfo = { activeEntitlementIds: [], allPurchasedProductIdentifiers: [] };

async function stored() {
  const raw = await AsyncStorage.getItem(SUPPORTER_DEVICE_STATE);

  return raw ? JSON.parse(raw) : null;
}

function storeError(code: string, extra: Record<string, unknown> = {}) {
  return Object.assign(new Error(`store ${code}`), { code, ...extra });
}

function failSheet(error: unknown) {
  rc.buySupporterProduct.mockImplementationOnce(async (_id, beforeSheet) => {
    await beforeSheet();
    throw error;
  });
}

beforeEach(async () => {
  jest.clearAllMocks();
  resetSupporterStore();
  await AsyncStorage.removeItem(SUPPORTER_DEVICE_STATE);
  rc.revenueCatApiKey.mockReturnValue('key');
  rc.ensureRevenueCatIdentity.mockResolvedValue(undefined);
  keys.getOrCreateDeviceKey.mockResolvedValue({ rcId: RC_ID } as never);
  rc.storeErrorCodeOf.mockImplementation((e) =>
    (e as { code?: unknown } | null)?.code === undefined
      ? undefined
      : String((e as { code: unknown }).code)
  );
  rc.buySupporterProduct.mockImplementation(async (_id, beforeSheet) => {
    await beforeSheet();

    return {
      productIdentifier: SMALL,
      transactionIdentifier: 't',
      customerInfo: supporterInfo,
    } as never;
  });
});

describe('purchaseSupporter', () => {
  it('marks the purchase pending before the store sheet opens, then clears it on success', async () => {
    let pendingDuringSheet: unknown = null;

    rc.buySupporterProduct.mockImplementationOnce(async (_id, beforeSheet) => {
      await beforeSheet();
      pendingDuringSheet = (await stored()).pending;

      return { customerInfo: supporterInfo } as never;
    });

    await expect(purchaseSupporter(SMALL)).resolves.toEqual({ ok: true });

    expect(pendingDuringSheet).toEqual({
      productId: SMALL,
      sinceMs: expect.any(Number),
      awaitingApproval: false,
    });
    expect((await stored()).pending).toBeNull();
    expect(sentry).not.toHaveBeenCalled();
  });

  it('reports "couldn\'t reach the store" for an offline purchase and keeps it pending', async () => {
    failSheet(storeError('35'));

    await expect(purchaseSupporter(SMALL)).resolves.toEqual({ ok: false, failure: 'network' });

    expect((await stored()).pending).not.toBeNull();
    expect(sentry).not.toHaveBeenCalled();
  });

  it('keeps a purchase pending after an unknown error (the result is unknown)', async () => {
    failSheet(storeError('10'));

    await purchaseSupporter(SMALL);

    expect((await stored()).pending).not.toBeNull();
  });

  it('is silent for a cancel and clears the pending purchase', async () => {
    failSheet(storeError('1', { userCancelled: true }));

    await expect(purchaseSupporter(SMALL)).resolves.toEqual({ ok: false, failure: 'cancelled' });

    expect((await stored()).pending).toBeNull();
    expect(sentry).not.toHaveBeenCalled();
  });

  it('restores instead when the store says the product was already bought (code 6)', async () => {
    failSheet(storeError('6'));
    rc.restorePurchases.mockResolvedValueOnce(supporterInfo as never);

    await expect(purchaseSupporter(SMALL)).resolves.toEqual({ ok: true });

    expect(rc.restorePurchases).toHaveBeenCalledTimes(1);
    expect((await stored()).pending).toBeNull();
    expect(sentry).not.toHaveBeenCalled();
  });

  it('waits for approval on code 20 and marks the purchase so', async () => {
    failSheet(storeError('20'));

    await expect(purchaseSupporter(SMALL)).resolves.toEqual({ ok: false, failure: 'pending' });

    expect((await stored()).pending).toMatchObject({ productId: SMALL, awaitingApproval: true });
    expect(sentry).not.toHaveBeenCalled();
  });

  it('explains "not allowed" (code 3) and clears the pending purchase', async () => {
    failSheet(storeError('3'));

    await expect(purchaseSupporter(SMALL)).resolves.toEqual({ ok: false, failure: 'not_allowed' });

    expect((await stored()).pending).toBeNull();
    expect(sentry).not.toHaveBeenCalled();
  });

  it('reports any other failure with tags only', async () => {
    failSheet(storeError('99'));

    await expect(purchaseSupporter(SMALL)).resolves.toEqual({ ok: false, failure: 'failed' });

    expect(sentry).toHaveBeenCalledTimes(1);
    const [message, options] = sentry.mock.calls[0] as unknown as [string, Record<string, unknown>];
    expect(message).toBe('supporter-purchase-failed');
    expect(options.tags).toEqual({
      supporter_stage: 'purchase',
      supporter_failure: 'failed',
      store_error_code: '99',
    });
    expect(JSON.stringify(options)).not.toContain(RC_ID);
  });

  it('treats a charge without the supporter entitlement as failed and keeps it pending', async () => {
    rc.buySupporterProduct.mockImplementationOnce(async (_id, beforeSheet) => {
      await beforeSheet();

      return { customerInfo: emptyInfo } as never;
    });

    await expect(purchaseSupporter(SMALL)).resolves.toEqual({ ok: false, failure: 'failed' });

    expect((await stored()).pending).not.toBeNull();
    expect(sentry).toHaveBeenCalledWith(
      'supporter-purchase-failed',
      expect.objectContaining({
        tags: expect.objectContaining({ store_error_code: 'no_entitlement' }),
      })
    );
  });

  it('reports a missing store product as not available', async () => {
    rc.buySupporterProduct.mockResolvedValueOnce(null);

    await expect(purchaseSupporter(LARGE)).resolves.toEqual({
      ok: false,
      failure: 'not_available',
    });
    expect(sentry).toHaveBeenCalledWith('supporter-purchase-not_available', expect.anything());
  });

  it('reports a damaged device key and never replaces it', async () => {
    keys.getOrCreateDeviceKey.mockRejectedValueOnce(new Error('bad key'));

    await expect(purchaseSupporter(SMALL)).resolves.toEqual({ ok: false, failure: 'device_key' });

    expect(keys.resetDeviceKey).not.toHaveBeenCalled();
    expect(rc.buySupporterProduct).not.toHaveBeenCalled();
    expect(sentry).toHaveBeenCalledWith('supporter-purchase-device_key', expect.anything());
  });

  it('reports not available when no key exists for this platform', async () => {
    rc.revenueCatApiKey.mockReturnValueOnce(null);

    await expect(purchaseSupporter(SMALL)).resolves.toEqual({
      ok: false,
      failure: 'not_available',
    });
    expect(keys.getOrCreateDeviceKey).not.toHaveBeenCalled();
  });
});

describe('restoreSupporter', () => {
  it('succeeds when the store shows the supporter entitlement', async () => {
    rc.restorePurchases.mockResolvedValueOnce(supporterInfo as never);

    await expect(restoreSupporter()).resolves.toEqual({ ok: true });
    expect((await stored()).owned).toBe(true);
  });

  it('says nothing was found when the store has no support', async () => {
    rc.restorePurchases.mockResolvedValueOnce(emptyInfo as never);

    await expect(restoreSupporter()).resolves.toEqual({ ok: false, failure: 'nothing_found' });
    expect(sentry).not.toHaveBeenCalled();
  });
});

describe('loadSupporterOffers', () => {
  it('asks for no offers when selling is off, but still records support it finds', async () => {
    rc.getFreshCustomerInfo.mockResolvedValueOnce(supporterInfo as never);

    await expect(loadSupporterOffers({ selling: false })).resolves.toEqual({
      ok: true,
      offers: [],
    });

    expect(rc.getSupporterOffers).not.toHaveBeenCalled();
    expect((await stored()).owned).toBe(true);
  });

  it('returns the store prices when selling', async () => {
    const offers = [{ productId: SMALL, priceString: '€1' }];
    rc.getFreshCustomerInfo.mockResolvedValueOnce(emptyInfo as never);
    rc.getSupporterOffers.mockResolvedValueOnce(offers);

    await expect(loadSupporterOffers({ selling: true })).resolves.toEqual({ ok: true, offers });
  });

  it.each(['2', '16'])(
    'files store problem or backend error %s under network and does not report it',
    async (code) => {
      rc.getFreshCustomerInfo.mockResolvedValueOnce(emptyInfo as never);
      rc.getSupporterOffers.mockRejectedValueOnce(storeError(code));

      await expect(loadSupporterOffers({ selling: true })).resolves.toEqual({
        ok: false,
        failure: 'network',
      });

      expect(sentry).not.toHaveBeenCalled();
    }
  );

  it('reports not available when the store sells nothing', async () => {
    rc.getFreshCustomerInfo.mockResolvedValueOnce(emptyInfo as never);
    rc.getSupporterOffers.mockResolvedValueOnce([]);

    await expect(loadSupporterOffers({ selling: true })).resolves.toEqual({
      ok: false,
      failure: 'not_available',
    });
  });
});

describe('checkPendingSupporter', () => {
  it('touches neither the device key nor RevenueCat when nothing is pending', async () => {
    await checkPendingSupporter();

    expect(keys.getOrCreateDeviceKey).not.toHaveBeenCalled();
    expect(keys.loadDeviceKeyInfo).not.toHaveBeenCalled();
    expect(rc.ensureRevenueCatIdentity).not.toHaveBeenCalled();
    expect(rc.restorePurchases).not.toHaveBeenCalled();
  });

  it('clears an expired pending purchase without the SDK', async () => {
    await AsyncStorage.setItem(
      SUPPORTER_DEVICE_STATE,
      JSON.stringify({ pending: { productId: SMALL, sinceMs: 0, awaitingApproval: true } })
    );

    await checkPendingSupporter();

    expect((await stored()).pending).toBeNull();
    expect(rc.ensureRevenueCatIdentity).not.toHaveBeenCalled();
    expect(keys.loadDeviceKeyInfo).not.toHaveBeenCalled();
  });

  it('clears a pending purchase when no device key exists, without making one', async () => {
    await AsyncStorage.setItem(
      SUPPORTER_DEVICE_STATE,
      JSON.stringify({
        pending: { productId: SMALL, sinceMs: Date.now(), awaitingApproval: false },
      })
    );
    keys.loadDeviceKeyInfo.mockResolvedValueOnce(null);

    await checkPendingSupporter();

    expect((await stored()).pending).toBeNull();
    expect(keys.getOrCreateDeviceKey).not.toHaveBeenCalled();
    expect(rc.restorePurchases).not.toHaveBeenCalled();
  });

  it('checks a live pending purchase under the stored id, recording any support found', async () => {
    await AsyncStorage.setItem(
      SUPPORTER_DEVICE_STATE,
      JSON.stringify({ pending: { productId: SMALL, sinceMs: Date.now(), awaitingApproval: true } })
    );
    keys.loadDeviceKeyInfo.mockResolvedValueOnce({ rcId: RC_ID } as never);
    rc.getFreshCustomerInfo.mockResolvedValueOnce(supporterInfo as never);

    await checkPendingSupporter();

    expect(rc.ensureRevenueCatIdentity).toHaveBeenCalledWith(RC_ID);
    expect(keys.getOrCreateDeviceKey).not.toHaveBeenCalled();
    expect(rc.restorePurchases).not.toHaveBeenCalled();
    expect(await stored()).toMatchObject({ owned: true, products: [SMALL] });
  });
});

describe('web twin', () => {
  it('sells, restores and buys nothing: every call answers not_available', async () => {
    await expect(web.loadSupporterOffers({ selling: true })).resolves.toEqual({
      ok: false,
      failure: 'not_available',
    });
    await expect(web.restoreSupporter()).resolves.toEqual({ ok: false, failure: 'not_available' });
    await expect(web.purchaseSupporter(SMALL)).resolves.toEqual({
      ok: false,
      failure: 'not_available',
    });
    await expect(web.checkPendingSupporter()).resolves.toBeUndefined();
    expect(keys.getOrCreateDeviceKey).not.toHaveBeenCalled();
  });
});
