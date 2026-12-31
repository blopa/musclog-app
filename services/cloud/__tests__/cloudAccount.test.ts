import { createHash } from 'node:crypto';

import { openAuthSessionAsync } from 'expo-web-browser';
import { Platform } from 'react-native';

import { getSessionGrant } from '@/services/premium/premiumService';

import { addSignInMethod, connectPhone, deleteCloudAccount, signInToCloud } from '../cloudAccount';
import { cloudClient, CloudError } from '../cloudClient';
import {
  deleteCloudCredential,
  readCloudCredential,
  saveCloudCredential,
} from '../cloudCredential';
import { isCloudOn, setCloudActivity, startCloudState, turnCloudOff } from '../cloudState';
import { syncNow } from '../cloudSync';
import { startOver } from '../startOver';

jest.mock('expo-crypto', () => {
  const node = jest.requireActual('node:crypto');
  return {
    CryptoDigestAlgorithm: { SHA256: 'SHA-256' },
    getRandomBytes: (length: number) => new Uint8Array(node.randomBytes(length)),
    digest: async (_algorithm: string, data: Uint8Array) =>
      new Uint8Array(node.createHash('sha256').update(data).digest()).buffer,
  };
});
jest.mock('expo-device', () => ({ modelName: 'Test Phone' }));
jest.mock('expo-web-browser', () => ({ openAuthSessionAsync: jest.fn() }));
jest.mock('@/lang/lang', () => ({ __esModule: true, default: { language: 'en-US' } }));
jest.mock('@/services/premium/premiumService', () => ({ getSessionGrant: jest.fn() }));
jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));
jest.mock('../cloudClient', () => ({
  ...jest.requireActual('../cloudClient'),
  cloudClient: {
    startLink: jest.fn(),
    finishLink: jest.fn(),
    startSignInMethod: jest.fn(),
    finishSignInMethod: jest.fn(),
    removePhone: jest.fn(async () => ({ deleted: true })),
    deleteAccount: jest.fn(),
  },
}));
jest.mock('../cloudCredential', () => ({
  readCloudCredential: jest.fn(),
  saveCloudCredential: jest.fn(),
  deleteCloudCredential: jest.fn(),
}));
jest.mock('../cloudSync', () => ({ syncNow: jest.fn(async () => {}) }));
jest.mock('../startOver', () => ({ startOver: jest.fn() }));

const client = jest.mocked(cloudClient);
const browser = jest.mocked(openAuthSessionAsync);
const grant = jest.mocked(getSessionGrant);
const read = jest.mocked(readCloudCredential);

const browserReturns = (query: string) =>
  browser.mockResolvedValue({ type: 'success', url: `https://musclog.app/cloud-link#${query}` });

const account = (phones: { id: string; is_this_phone: boolean }[]) =>
  ({ device_token: 'device-token', account: { phones } }) as never;

beforeEach(async () => {
  setCloudActivity(Promise.resolve());
  await turnCloudOff();
  jest.clearAllMocks();
  grant.mockResolvedValue({ ok: true, value: { sessionToken: 'iron' } } as never);
  client.startLink.mockResolvedValue({ url: 'https://sign.in' });
  client.startSignInMethod.mockResolvedValue({ url: 'https://add' });
  client.finishSignInMethod.mockResolvedValue({ added: 'apple' });
  client.finishLink.mockResolvedValue(account([{ id: 'phone-1', is_this_phone: true }]));
  client.deleteAccount.mockResolvedValue({ deleted: true });
  read.mockResolvedValue(null);
  browserReturns('code=the-code');
});

describe('signInToCloud', () => {
  it('uses the Iron token and a PKCE pair', async () => {
    const signedIn = await signInToCloud();

    const [token, body] = client.startLink.mock.calls[0];
    expect(token).toBe('iron');
    expect(signedIn?.code).toBe('the-code');
    expect(signedIn?.verifier).toMatch(/^[\w-]{43}$/);
    expect(body.code_challenge).toMatch(/^[\w-]{43}$/);
    expect(body.code_challenge).toBe(
      createHash('sha256')
        .update(signedIn?.verifier ?? '')
        .digest('base64url')
    );
    expect(body).toMatchObject({ phone_label: 'Test Phone', language: 'en-US' });
  });

  it('is nothing when the browser is closed', async () => {
    browser.mockResolvedValue({ type: 'cancel' } as never);

    await expect(signInToCloud()).resolves.toBeNull();
  });

  it('is nothing when the person cancels at the provider', async () => {
    browserReturns('error=cancelled');

    await expect(signInToCloud()).resolves.toBeNull();
  });

  it('names what went wrong at the provider', async () => {
    browserReturns('error=link_expired');

    await expect(signInToCloud()).rejects.toMatchObject({ failure: 'link_expired' });
  });

  it.each(['error=surprise', 'nothing=here'])('is unavailable for %s', async (query) => {
    browserReturns(query);

    await expect(signInToCloud()).rejects.toMatchObject({ failure: 'unavailable' });
  });

  it.each(['not_enrolled', 'unknown_device', 'subscription_required'])(
    'signs in without a token when this phone has no subscription (%s)',
    async (failure) => {
      grant.mockResolvedValue({ ok: false, failure } as never);

      await expect(signInToCloud()).resolves.toMatchObject({ code: 'the-code' });
      expect(client.startLink.mock.calls[0][0]).toBeUndefined();
    }
  );

  it.each([
    ['network', 'offline'],
    ['server', 'entitlement_unavailable'],
  ])('maps the Iron failure %s to %s', async (failure, expected) => {
    grant.mockResolvedValue({ ok: false, failure } as never);

    await expect(signInToCloud()).rejects.toMatchObject({ failure: expected });
    expect(client.startLink).not.toHaveBeenCalled();
  });
});

describe('connectPhone', () => {
  const signedIn = { code: 'the-code', verifier: 'the-verifier' };

  it('saves the credential, starts over, turns Cloud on and syncs, in that order', async () => {
    const order: string[] = [];
    jest.mocked(saveCloudCredential).mockImplementation(async () => {
      order.push(`credential:${isCloudOn()}`);
    });
    jest.mocked(startOver).mockImplementation(async () => {
      order.push(`startOver:${isCloudOn()}`);
    });
    jest.mocked(syncNow).mockImplementation(async () => {
      order.push(`sync:${isCloudOn()}`);
    });

    await connectPhone(signedIn);

    expect(order).toEqual(['credential:false', 'startOver:false', 'sync:true']);
    expect(saveCloudCredential).toHaveBeenCalledWith({
      token: 'device-token',
      phoneId: 'phone-1',
    });
  });

  it('sends the phone to replace', async () => {
    await connectPhone(signedIn, 'old-phone');

    expect(client.finishLink).toHaveBeenCalledWith({
      code: 'the-code',
      code_verifier: 'the-verifier',
      replace_phone_id: 'old-phone',
    });
  });

  it('passes a device limit on and saves nothing', async () => {
    const error = new CloudError('device_limit', [{ id: 'a' } as never]);
    client.finishLink.mockRejectedValue(error);

    await expect(connectPhone(signedIn)).rejects.toBe(error);

    expect(saveCloudCredential).not.toHaveBeenCalled();
    expect(startOver).not.toHaveBeenCalled();
    expect(isCloudOn()).toBe(false);
  });

  it('saves nothing when the account does not name this phone', async () => {
    client.finishLink.mockResolvedValue(account([{ id: 'other', is_this_phone: false }]));

    await expect(connectPhone(signedIn)).rejects.toMatchObject({ failure: 'unavailable' });
    expect(saveCloudCredential).not.toHaveBeenCalled();
  });

  it('removes an older credential of this phone from its account', async () => {
    read.mockResolvedValue({ token: 'old-token', phoneId: 'old-phone' });

    await connectPhone(signedIn);

    expect(deleteCloudCredential).toHaveBeenCalled();
    expect(client.removePhone).toHaveBeenCalledWith('old-token', 'old-phone');
    expect(jest.mocked(deleteCloudCredential).mock.invocationCallOrder[0]).toBeLessThan(
      jest.mocked(saveCloudCredential).mock.invocationCallOrder[0]
    );
  });
});

describe('addSignInMethod', () => {
  beforeEach(() => {
    read.mockResolvedValue({ token: 'device-token', phoneId: 'phone-1' });
  });

  it('answers with the added provider', async () => {
    await expect(addSignInMethod()).resolves.toBe('apple');
    expect(client.startSignInMethod).toHaveBeenCalledWith('device-token', 'en-US');
    expect(client.finishSignInMethod).toHaveBeenCalledWith('device-token', { code: 'the-code' });
  });

  it('is nothing when the browser is closed', async () => {
    browser.mockResolvedValue({ type: 'dismiss' } as never);

    await expect(addSignInMethod()).resolves.toBeNull();
    expect(client.finishSignInMethod).not.toHaveBeenCalled();
  });

  it('passes on why the sign-in could not be added', async () => {
    const error = new CloudError('sign_in_method_exists', [], 'google');
    client.finishSignInMethod.mockRejectedValue(error);

    await expect(addSignInMethod()).rejects.toBe(error);
  });

  it('is unauthorized without a credential', async () => {
    read.mockResolvedValue(null);

    await expect(addSignInMethod()).rejects.toMatchObject({ failure: 'unauthorized' });
  });
});

describe('deleteCloudAccount', () => {
  beforeEach(async () => {
    read.mockResolvedValue({ token: 'device-token', phoneId: 'phone-1' });
    await startCloudState();
  });

  it('turns Cloud off and drops the credential', async () => {
    await deleteCloudAccount();

    expect(client.deleteAccount).toHaveBeenCalledWith('device-token');
    expect(isCloudOn()).toBe(false);
    expect(deleteCloudCredential).toHaveBeenCalled();
  });

  it('keeps Cloud on and the credential when the delete fails', async () => {
    client.deleteAccount.mockRejectedValue(new CloudError('offline'));

    await expect(deleteCloudAccount()).rejects.toMatchObject({ failure: 'offline' });

    expect(isCloudOn()).toBe(true);
    expect(deleteCloudCredential).not.toHaveBeenCalled();
  });
});

describe('the way back from the browser', () => {
  const os = { OS: Platform.OS, Version: Platform.Version };
  const onIos = (version: string) => {
    Object.defineProperty(Platform, 'OS', { configurable: true, get: () => 'ios' });
    Object.defineProperty(Platform, 'Version', { configurable: true, get: () => version });
  };

  afterEach(() => {
    Object.defineProperty(Platform, 'OS', { configurable: true, get: () => os.OS });
    Object.defineProperty(Platform, 'Version', { configurable: true, get: () => os.Version });
  });

  it('asks for the https link of the website, which only this app owns', async () => {
    await signInToCloud();

    expect(browser).toHaveBeenCalledWith('https://sign.in', 'https://musclog.app/cloud-link', {
      showInRecents: true,
      preferUniversalLinks: true,
    });
  });

  it.each(['17.0', '17.3.1', '16.7'])('refuses iOS %s before anything is sent', async (version) => {
    onIos(version);

    await expect(signInToCloud()).rejects.toMatchObject({ failure: 'unsupported_system' });
    await expect(addSignInMethod()).rejects.toMatchObject({ failure: 'unsupported_system' });
    expect(client.startLink).not.toHaveBeenCalled();
  });

  it.each(['17.4', '17.10', '26.0'])('signs in on iOS %s', async (version) => {
    onIos(version);

    await expect(signInToCloud()).resolves.toMatchObject({ code: 'the-code' });
  });
});
