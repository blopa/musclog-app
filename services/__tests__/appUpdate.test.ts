import AsyncStorage from '@react-native-async-storage/async-storage';

import { checkAppUpdate, dismissAppUpdate } from '@/services/appUpdate';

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
