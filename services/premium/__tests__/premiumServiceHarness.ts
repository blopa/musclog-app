import { PREMIUM_DEVICE_STATE } from '@/constants/misc';
import { resetPremiumConfigCache } from '@/services/premium/premiumService';
import { HOSTED_REQUEST_TIMEOUT_MS } from '@/utils/premium/hostedClient';
import {
  bytesToHex,
  deriveRcId,
  generateDeviceKey,
  signDeviceMessage,
} from '@/utils/premium/deviceKeyCrypto';

import { storage, keyStore, rc } from './premiumServiceMocks';

export const BASE = 'https://ai.test';
export const SESSION_TOKEN = 'SESSION-TOKEN-SECRET-42';
export const NOW = 1_800_000_000_000;
export const HOUR = 3_600_000;

type PremiumTestKeys = { secretKey: Uint8Array; publicKey: Uint8Array; rcId: string };

export const harness: {
  saved: Map<string, string>;
  keys: PremiumTestKeys;
  nextKeys: PremiumTestKeys;
  fetchMock: jest.Mock;
  order: string[];
} = { saved: new Map(), keys: makeKeys(3), nextKeys: makeKeys(4), fetchMock: jest.fn(), order: [] };

export function makeKeys(seed: number) {
  const { secretKey, publicKey } = generateDeviceKey(new Uint8Array(48).fill(seed));

  return { secretKey, publicKey, rcId: deriveRcId(publicKey) };
}

export function keyInfo(k: { publicKey: Uint8Array; rcId: string }) {
  return {
    rcId: k.rcId,
    publicKeyHex: bytesToHex(k.publicKey),
    createdAtMs: NOW,
    storage: 'test',
  };
}

export function jsonResponse(status: number, body: unknown) {
  return { status, ok: status >= 200 && status < 300, json: async () => body };
}

export function grantBody(usedPct = 10) {
  return {
    session_token: SESSION_TOKEN,
    expires_at: new Date(Date.now() + HOUR).toISOString(),
    period: { used_pct: usedPct, resets_at: '2026-12-15T00:00:00.000Z' },
    devices: { count: 1, max: 3 },
  };
}

export function workerFetch(
  overrides: Partial<Record<string, (init?: RequestInit) => unknown>> = {}
) {
  let counter = 0;

  return jest.fn(async (url: string, init?: RequestInit) => {
    const path = new URL(url).pathname;
    const method = init?.method ?? 'GET';
    const override = overrides[`${method} ${path}`];

    if (override) {
      return override(init) as ReturnType<typeof jsonResponse>;
    }

    if (path === '/v1/challenge') {
      counter += 1;

      return jsonResponse(200, { nonce: `nonce-${counter}` });
    }

    if (path === '/v1/enroll' || path === '/v1/session') {
      return jsonResponse(200, grantBody());
    }

    if (path === '/v1/usage') {
      return jsonResponse(200, {
        status: 'active',
        used_pct: 33,
        resets_at: '2026-12-15T00:00:00.000Z',
        devices: { count: 1, max: 3 },
      });
    }

    if (path === '/v1/config') {
      return jsonResponse(200, {
        enabled: true,
        accepting_new: true,
        vision_enabled: false,
        image: null,
        minAppVersion: null,
      });
    }

    return jsonResponse(404, { error: { code: 'invalid_request' } });
  });
}

export function requestsTo(path: string) {
  return harness.fetchMock.mock.calls.filter(([url]) => new URL(url as string).pathname === path);
}

export function authOf(call: unknown[]) {
  return ((call[1] as RequestInit).headers as Record<string, string>).authorization;
}

export function stateOf(): Record<string, unknown> {
  return JSON.parse(harness.saved.get(PREMIUM_DEVICE_STATE) ?? '{}') as Record<string, unknown>;
}

export function wireSigning() {
  keyStore.signWithDeviceKey.mockImplementation(
    async (purpose: 'enroll' | 'session', nonce: string) => {
      const signature = signDeviceMessage(
        harness.keys.secretKey,
        purpose,
        harness.keys.rcId,
        nonce
      );

      return {
        rcId: harness.keys.rcId,
        publicKeyHex: bytesToHex(harness.keys.publicKey),
        signatureHex: bytesToHex(signature),
      };
    }
  );
}

beforeEach(() => {
  jest.clearAllMocks();
  resetPremiumConfigCache();
  process.env.EXPO_PUBLIC_HOSTED_AI_BASE_URL = BASE;

  harness.saved = new Map();
  storage.getItem.mockImplementation(async (key: string) => harness.saved.get(key) ?? null);
  storage.setItem.mockImplementation(async (key: string, value: string) => {
    harness.saved.set(key, value);
  });
  storage.removeItem.mockImplementation(async (key: string) => {
    harness.saved.delete(key);
  });

  harness.keys = makeKeys(3);
  harness.nextKeys = makeKeys(4);
  harness.order = [];

  keyStore.loadDeviceKeyInfo.mockImplementation(async () => keyInfo(harness.keys));
  keyStore.getOrCreateDeviceKey.mockImplementation(async () => {
    harness.order.push('key');

    return keyInfo(harness.keys);
  });
  keyStore.resetDeviceKey.mockImplementation(async () => {
    harness.keys = harness.nextKeys;

    return keyInfo(harness.keys);
  });
  wireSigning();

  rc.configureRevenueCat.mockImplementation(async () => {
    harness.order.push('configure');

    return { appUserID: harness.keys.rcId, alreadyConfigured: false, matchesRequested: true };
  });
  rc.ensureRevenueCatIdentity.mockImplementation(async (rcId: string) => {
    const configured = await rc.configureRevenueCat(rcId);

    if (!configured.matchesRequested) {
      await rc.logInTo(rcId);
    }
  });
  rc.buyPlan.mockImplementation(async () => {
    harness.order.push('buy');

    return {};
  });
  rc.restorePurchases.mockImplementation(async () => {
    harness.order.push('restore');

    return {};
  });
  rc.logInTo.mockResolvedValue(undefined);
  rc.getConfiguredAppUserId.mockReturnValue(null);

  harness.fetchMock = workerFetch();
  global.fetch = harness.fetchMock as unknown as typeof fetch;

  jest.spyOn(global, 'setTimeout').mockImplementation(((cb: () => void, ms?: number) => {
    if (ms !== undefined && ms >= HOSTED_REQUEST_TIMEOUT_MS) {
      return 0;
    }

    cb();

    return 0;
  }) as unknown as typeof setTimeout);
});

afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
});
