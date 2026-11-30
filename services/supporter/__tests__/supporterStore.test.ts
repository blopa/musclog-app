import AsyncStorage from '@react-native-async-storage/async-storage';

import { SUPPORTER_DEVICE_STATE } from '@/constants/misc';
import {
  clearPendingPurchase,
  loadSupporterRecord,
  noteCustomerInfo,
  resetSupporterStore,
  setSupporterIconBadge,
  shouldBadgeAppIcon,
  startPendingPurchase,
} from '@/services/supporter/supporterStore';

const LARGE = 'musclog_supporter_large';
const SMALL = 'musclog_supporter_small';

const supporterInfo = (products: string[] = []) => ({
  activeEntitlementIds: ['supporter'],
  allPurchasedProductIdentifiers: products,
});

async function stored() {
  const raw = await AsyncStorage.getItem(SUPPORTER_DEVICE_STATE);

  return raw ? JSON.parse(raw) : null;
}

beforeEach(async () => {
  jest.restoreAllMocks();
  resetSupporterStore();
  await AsyncStorage.removeItem(SUPPORTER_DEVICE_STATE);
});

describe('noteCustomerInfo', () => {
  it('is harmless for undefined and null and reports the stored ownership', async () => {
    await expect(noteCustomerInfo(undefined)).resolves.toBe(false);
    await expect(noteCustomerInfo(null)).resolves.toBe(false);

    await noteCustomerInfo(supporterInfo([SMALL]));

    await expect(noteCustomerInfo(null)).resolves.toBe(true);
    expect((await stored()).owned).toBe(true);
  });

  it('records support and writes it to storage', async () => {
    await expect(noteCustomerInfo(supporterInfo([LARGE]))).resolves.toBe(true);

    expect(await stored()).toMatchObject({ owned: true, products: [LARGE] });
  });

  it('never removes support for an empty answer', async () => {
    await noteCustomerInfo(supporterInfo([LARGE]));
    await expect(
      noteCustomerInfo({ activeEntitlementIds: [], allPurchasedProductIdentifiers: [] })
    ).resolves.toBe(true);

    expect(await stored()).toMatchObject({ owned: true, products: [LARGE] });
  });

  it('answers false instead of throwing when storage fails', async () => {
    jest.spyOn(AsyncStorage, 'getItem').mockRejectedValueOnce(new Error('disk'));

    await expect(noteCustomerInfo(null)).resolves.toBe(false);
  });
});

describe('unreadable storage', () => {
  it('never overwrites a record it could not read', async () => {
    await AsyncStorage.setItem(
      SUPPORTER_DEVICE_STATE,
      JSON.stringify({ owned: true, products: [SMALL] })
    );
    const read = jest.spyOn(AsyncStorage, 'getItem').mockRejectedValueOnce(new Error('locked'));
    const write = jest.spyOn(AsyncStorage, 'setItem');
    write.mockClear();

    await noteCustomerInfo(supporterInfo([LARGE]));

    expect(read).toHaveBeenCalled();
    expect(write).not.toHaveBeenCalled();
    expect(JSON.parse((await AsyncStorage.getItem(SUPPORTER_DEVICE_STATE)) as string)).toEqual({
      owned: true,
      products: [SMALL],
    });
  });
});

describe('concurrent writes', () => {
  it('keep each other: a badge switch and a pending purchase both land', async () => {
    await Promise.all([
      setSupporterIconBadge(false),
      startPendingPurchase(LARGE, 123),
      noteCustomerInfo(supporterInfo([SMALL])),
    ]);

    expect(await stored()).toMatchObject({
      owned: true,
      products: [SMALL],
      iconBadge: false,
      pending: { productId: LARGE, sinceMs: 123, awaitingApproval: false },
    });
  });

  it('a pending clear waits for an earlier pending start', async () => {
    await Promise.all([startPendingPurchase(SMALL, 1), clearPendingPurchase()]);

    expect((await stored()).pending).toBeNull();
  });
});

describe('shouldBadgeAppIcon', () => {
  it('follows owned and the icon switch', async () => {
    expect(await shouldBadgeAppIcon()).toBe(false);

    await noteCustomerInfo(supporterInfo([SMALL]));
    expect(await shouldBadgeAppIcon()).toBe(true);

    await setSupporterIconBadge(false);
    expect(await shouldBadgeAppIcon()).toBe(false);
  });

  it('is off for a badge switched on without ownership', async () => {
    await setSupporterIconBadge(true);

    expect(await shouldBadgeAppIcon()).toBe(false);
    expect((await loadSupporterRecord()).owned).toBe(false);
  });
});
