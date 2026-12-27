import AsyncStorage from '@react-native-async-storage/async-storage';
import fs from 'fs';
import path from 'path';

import { checkAppUpdate, dismissAppUpdate, isApkUpdateCheckEnabled } from '@/services/appUpdate';

jest.mock('@/utils/appVersion', () => ({ getAppVersion: () => '2.19.0' }));

const fetchMock = jest.fn();
const signal = new AbortController().signal;

beforeEach(async () => {
  jest.clearAllMocks();
  await AsyncStorage.clear();
  global.fetch = fetchMock;
  fetchMock.mockResolvedValue({ ok: true, json: async () => ({ tag_name: 'v2.20.0' }) });
});

test('returns a newer release and passes the cancellation signal', async () => {
  await expect(checkAppUpdate(signal)).resolves.toBe('2.20.0');
  expect(fetchMock).toHaveBeenCalledWith(
    'https://api.github.com/repos/blopa/musclog-app/releases/latest',
    { signal }
  );
});

test.each(['v2.19.0', '2.18.99', 'v2.20.0-beta', 'vv2.20.0', 'invalid', null])(
  'ignores equal, older, and malformed tags: %s',
  async (tag_name) => {
    fetchMock.mockResolvedValue({ ok: true, json: async () => ({ tag_name }) });
    await expect(checkAppUpdate(signal)).resolves.toBeNull();
  }
);

test('remembers dismissal for one release but offers a newer one', async () => {
  await dismissAppUpdate('2.20.0');
  await expect(checkAppUpdate(signal)).resolves.toBeNull();
  fetchMock.mockResolvedValue({ ok: true, json: async () => ({ tag_name: 'v2.21.0' }) });
  await expect(checkAppUpdate(signal)).resolves.toBe('2.21.0');
});

test('propagates HTTP failures', async () => {
  fetchMock.mockResolvedValue({ ok: false, status: 403 });
  await expect(checkAppUpdate(signal)).rejects.toThrow('Release lookup failed: 403');
});

test('propagates cancellation', async () => {
  const error = Object.assign(new Error('Aborted'), { name: 'AbortError' });
  fetchMock.mockRejectedValue(error);
  await expect(checkAppUpdate(signal)).rejects.toBe(error);
});

test('looks for a release on the sideloaded Android APK', () => {
  expect(isApkUpdateCheckEnabled({ platform: 'android', flag: '1', dev: false })).toBe(true);
});

test.each([
  ['iOS', 'ios', '1', false],
  ['the web', 'web', '1', false],
  ['a store build', 'android', undefined, false],
  ['a development build', 'android', '1', true],
] as const)('never looks for a release on %s', (_name, platform, flag, dev) => {
  expect(isApkUpdateCheckEnabled({ platform, flag, dev })).toBe(false);
});

test('turns the check on in the APK build profile only', () => {
  const { build } = JSON.parse(fs.readFileSync(path.join(__dirname, '../../eas.json'), 'utf8')) as {
    build: Record<string, { env?: Record<string, string> }>;
  };

  expect(
    Object.keys(build).filter((name) => build[name].env?.EXPO_PUBLIC_APK_UPDATE_CHECK)
  ).toEqual(['production-apk']);
});
