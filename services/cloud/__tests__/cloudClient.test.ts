import { handleError } from '@/utils/handleError';

import { cloudClient, CloudError } from '../cloudClient';

jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));

const BASE = 'https://cloud.example';
const fetchMock = jest.fn();
const realFetch = global.fetch;

const answer = (status: number, body: string) => ({
  ok: status < 400,
  status,
  text: async () => body,
});

const failureOf = (promise: Promise<unknown>) =>
  promise.then(
    () => {
      throw new Error('resolved');
    },
    (error: CloudError) => error
  );

const hangUntilAborted = (_url: string, { signal }: RequestInit) =>
  new Promise((_resolve, reject) => {
    signal?.addEventListener('abort', () => reject(new Error('aborted')));
  });

beforeEach(() => {
  process.env.EXPO_PUBLIC_CLOUD_BASE_URL = BASE;
  global.fetch = fetchMock as unknown as typeof fetch;
  fetchMock.mockReset();
});

afterAll(() => {
  delete process.env.EXPO_PUBLIC_CLOUD_BASE_URL;
  global.fetch = realFetch;
});

describe('without an address', () => {
  it('is unavailable and sends nothing', async () => {
    delete process.env.EXPO_PUBLIC_CLOUD_BASE_URL;

    expect((await failureOf(cloudClient.status())).failure).toBe('unavailable');
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe('cloudClient requests', () => {
  it('sends the bearer token and a JSON body', async () => {
    fetchMock.mockResolvedValue(answer(200, '{"url":"https://sign.in"}'));

    await expect(cloudClient.startSignInMethod('secret', 'en-US')).resolves.toEqual({
      url: 'https://sign.in',
    });

    expect(fetchMock).toHaveBeenCalledWith(
      `${BASE}/v1/sign-in-methods`,
      expect.objectContaining({
        method: 'POST',
        headers: { authorization: 'Bearer secret', 'content-type': 'application/json' },
        body: '{"language":"en-US"}',
      })
    );
  });

  it('sends neither header nor body when there is none', async () => {
    const status = { accepting: true, providers: [] };
    fetchMock.mockResolvedValue(answer(200, JSON.stringify(status)));

    await expect(cloudClient.status()).resolves.toEqual(status);

    expect(fetchMock.mock.calls[0][1]).toMatchObject({ headers: {}, body: undefined });
  });

  it('escapes the phone id in the path', async () => {
    fetchMock.mockResolvedValue(answer(200, '{"deleted":true}'));

    await cloudClient.removePhone('secret', 'a/b');

    expect(fetchMock.mock.calls[0][0]).toBe(`${BASE}/v1/phones/a%2Fb`);
  });

  it('carries the code, phones and provider of a server error', async () => {
    const phones = [
      {
        id: 'p1',
        label: 'Pixel',
        last_seen_day: '2026-12-30',
        is_this_phone: false,
        writes_health: true,
      },
    ];
    fetchMock.mockResolvedValue(
      answer(409, JSON.stringify({ error: { code: 'device_limit', phones, provider: 'google' } }))
    );

    const error = await failureOf(cloudClient.account('secret'));

    expect(error).toBeInstanceOf(CloudError);
    expect(error).toMatchObject({ failure: 'device_limit', phones, provider: 'google' });
  });

  it.each(['{"error":{"code":"teapot"}}', '{}', '[]', ''])(
    'calls the error body %s unavailable',
    async (body) => {
      fetchMock.mockResolvedValue(answer(500, body));

      expect(await failureOf(cloudClient.status())).toMatchObject({
        failure: 'unavailable',
        phones: [],
        provider: null,
      });
    }
  );

  it('reads an answer that is not JSON as unavailable', async () => {
    fetchMock.mockResolvedValue(answer(502, '<html>Bad gateway</html>'));

    expect((await failureOf(cloudClient.status())).failure).toBe('unavailable');
  });

  it('refuses an answer that lacks something, and says what without repeating a value', async () => {
    fetchMock.mockResolvedValue(answer(200, '{"accepting":"secret value"}'));

    expect((await failureOf(cloudClient.status())).failure).toBe('unavailable');
    expect(handleError).toHaveBeenCalledWith(
      new Error('unexpected answer: accepting'),
      'cloud.unexpectedAnswer',
      { showSnackbar: false }
    );
  });

  it('accepts what a newer server adds and what an older one does not say yet', async () => {
    const sync = {
      seq: 4,
      more: false,
      documents: [{ kind: 'notes_month', key: '2026-12', seq: 4, rows: { notes: [{ id: 'n' }] } }],
      push: 'stored',
      too_large: [],
      documents_left_today: 100,
      assistant_connected: false,
      writes_health: false,
      epoch: '1',
      access_changed_at: 0,
    };
    fetchMock.mockResolvedValue(answer(200, JSON.stringify({ ...sync, weather: 'sunny' })));
    const request = { since: 0, time_zone: 'UTC', known_columns: {}, documents: [] };

    await expect(
      cloudClient.sync('secret', request, new AbortController().signal)
    ).resolves.toEqual({ ...sync, refused: [] });
  });

  it('reads a network failure as offline', async () => {
    fetchMock.mockRejectedValue(new TypeError('Network request failed'));

    expect((await failureOf(cloudClient.status())).failure).toBe('offline');
  });

  it('aborts the request when the passed signal aborts', async () => {
    fetchMock.mockImplementation(hangUntilAborted);
    const controller = new AbortController();
    const failure = failureOf(
      cloudClient.sync(
        'secret',
        { since: 0, time_zone: 'UTC', known_columns: {}, documents: [] },
        controller.signal
      )
    );

    controller.abort();

    expect((await failure).failure).toBe('offline');
    expect(fetchMock.mock.calls[0][1].signal.aborted).toBe(true);
  });

  it('gives up after 30 seconds', async () => {
    jest.useFakeTimers();
    fetchMock.mockImplementation(hangUntilAborted);
    const failure = failureOf(cloudClient.status());

    await jest.advanceTimersByTimeAsync(29_999);
    expect(fetchMock.mock.calls[0][1].signal.aborted).toBe(false);
    await jest.advanceTimersByTimeAsync(1);

    expect((await failure).failure).toBe('offline');
    jest.useRealTimers();
  });
});
