import AsyncStorage from '@react-native-async-storage/async-storage';

import {
  loadDeviceKeyInfo,
  getOrCreateDeviceKey,
  resetDeviceKey,
  signWithDeviceKey,
} from '@/services/premium/deviceKeyStore';
import {
  buyPlan,
  configureRevenueCat,
  ensureRevenueCatIdentity,
  getConfiguredAppUserId,
  logInTo,
  restorePurchases,
} from '@/services/premium/revenueCat';

import { reportPremiumFailure } from '@/services/premium/premiumTelemetry';

jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: {
    getItem: jest.fn(),
    setItem: jest.fn(),
    removeItem: jest.fn(),
  },
}));

jest.mock('@/services/premium/deviceKeyStore', () => ({
  loadDeviceKeyInfo: jest.fn(),
  getOrCreateDeviceKey: jest.fn(),
  resetDeviceKey: jest.fn(),
  signWithDeviceKey: jest.fn(),
}));

jest.mock('@/services/premium/revenueCat', () => ({
  configureRevenueCat: jest.fn(),
  ensureRevenueCatIdentity: jest.fn(),
  buyPlan: jest.fn(),
  restorePurchases: jest.fn(),
  logInTo: jest.fn(),
  getConfiguredAppUserId: jest.fn(),
  STORE_ALREADY_PURCHASED: '6',
  STORE_CANCELLED: '1',
  isStoreNetworkError: (code: string | undefined) => code === '10' || code === '35',
  storeErrorCodeOf: (e: { code?: unknown } | null) =>
    e?.code === undefined || e?.code === null ? undefined : String(e.code),
}));

jest.mock('@/services/premium/premiumTelemetry', () => ({
  reportPremiumFailure: jest.fn(),
}));

jest.mock('@/services/supporter/supporterStore', () => ({
  noteCustomerInfo: jest.fn(async () => false),
}));

export const report = reportPremiumFailure as jest.Mock;

export const storage = AsyncStorage as jest.Mocked<typeof AsyncStorage>;
export const keyStore = {
  loadDeviceKeyInfo: loadDeviceKeyInfo as jest.Mock,
  getOrCreateDeviceKey: getOrCreateDeviceKey as jest.Mock,
  resetDeviceKey: resetDeviceKey as jest.Mock,
  signWithDeviceKey: signWithDeviceKey as jest.Mock,
};
export const rc = {
  configureRevenueCat: configureRevenueCat as jest.Mock,
  ensureRevenueCatIdentity: ensureRevenueCatIdentity as jest.Mock,
  buyPlan: buyPlan as jest.Mock,
  restorePurchases: restorePurchases as jest.Mock,
  logInTo: logInTo as jest.Mock,
  getConfiguredAppUserId: getConfiguredAppUserId as jest.Mock,
};
