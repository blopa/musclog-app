/**
 * @jest-environment jsdom
 */

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import { act, createElement, type ReactNode } from 'react';

import { findAlternateBarcodeSource, useFoodProductDetails } from '@/hooks/useFoodProductDetails';

let mockFoodSearchSource = 'both';

jest.mock('@/hooks/useSettings', () => ({
  useSettings: () => ({ foodSearchSource: mockFoodSearchSource }),
}));

type Provider = 'openfood' | 'usda' | 'musclog';
/** What a provider does: has the product, lacks it, answers with a failing status, or is unreachable. */
type Behavior = 'found' | 'missing' | 'offline' | 'hang' | number;

let behaviors: Record<Provider, Behavior>;
let calls: { provider: Provider; signal?: AbortSignal }[] = [];

const providerOf = (url: string): Provider =>
  url.includes('openfoodfacts') ? 'openfood' : url.includes('nal.usda') ? 'usda' : 'musclog';

const respond = (status: number, body: unknown) => ({
  ok: status < 400,
  status,
  json: async () => body,
});

function installFetch() {
  global.fetch = jest.fn(async (url: string, init?: { signal?: AbortSignal }) => {
    const provider = providerOf(url);
    const behavior = behaviors[provider];
    calls.push({ provider, signal: init?.signal });

    if (behavior === 'offline') {
      throw new TypeError('Network request failed');
    }

    if (behavior === 'hang') {
      return new Promise((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () =>
          reject(Object.assign(new Error('aborted'), { name: 'AbortError' }))
        );
      });
    }

    if (typeof behavior === 'number') {
      return respond(behavior, {});
    }

    if (provider === 'usda') {
      return respond(200, { foods: behavior === 'found' ? [{ fdcId: 1 }] : [] });
    }

    if (behavior === 'missing') {
      return respond(404, { status: 'failure' });
    }

    return respond(
      200,
      provider === 'openfood' ? { status: 'success', product: { code: '1' } } : { name: 'Oats' }
    );
  }) as unknown as typeof fetch;
}

function createWrapper() {
  // The app's defaults, with instant retries.
  const client = new QueryClient({ defaultOptions: { queries: { retry: 2, retryDelay: 0 } } });
  return ({ children }: { children: ReactNode }) =>
    createElement(QueryClientProvider, { client }, children);
}

const countCalls = (provider: Provider) =>
  calls.filter((call) => call.provider === provider).length;

describe('useFoodProductDetails', () => {
  beforeEach(() => {
    calls = [];
    mockFoodSearchSource = 'both';
    behaviors = { openfood: 'missing', usda: 'missing', musclog: 'missing' };
    installFetch();
  });

  it.each(['openfood', 'usda', 'musclog', 'both'])(
    'reports a lookup made offline as an error and tries again next time (%s)',
    async (source) => {
      mockFoodSearchSource = source;
      behaviors = { openfood: 'offline', usda: 'offline', musclog: 'offline' };
      const wrapper = createWrapper();

      const first = renderHook(() => useFoodProductDetails('123'), { wrapper });
      await waitFor(() => expect(first.result.current.isLoadingError).toBe(true));
      expect(first.result.current.data).toBeUndefined();
      first.unmount();

      behaviors = { openfood: 'found', usda: 'found', musclog: 'found' };
      const second = renderHook(() => useFoodProductDetails('123'), { wrapper });

      // The old error must not be on screen while the new lookup runs.
      expect(second.result.current.isLoadingError).toBe(false);
      expect(second.result.current.isLoading).toBe(true);
      await waitFor(() => expect(second.result.current.data?.status).toBe('success'));
    }
  );

  it('retries an unreachable provider once', async () => {
    mockFoodSearchSource = 'openfood';
    behaviors.openfood = 'offline';

    const { result } = renderHook(() => useFoodProductDetails('123'), {
      wrapper: createWrapper(),
    });

    await waitFor(() => expect(result.current.isLoadingError).toBe(true));
    expect(countCalls('openfood')).toBe(2);
  });

  it.each([429, 500, 503])(
    'treats HTTP %s as a failed lookup, not a missing product',
    async (s) => {
      mockFoodSearchSource = 'openfood';
      behaviors.openfood = s;

      const { result } = renderHook(() => useFoodProductDetails('123'), {
        wrapper: createWrapper(),
      });

      await waitFor(() => expect(result.current.isLoadingError).toBe(true));
    }
  );

  it('remembers that no provider has the product', async () => {
    const wrapper = createWrapper();

    const first = renderHook(() => useFoodProductDetails('123'), { wrapper });
    await waitFor(() =>
      expect(first.result.current.data).toEqual({ status: 'failure', code: '123' })
    );
    first.unmount();
    const callsSoFar = calls.length;

    const second = renderHook(() => useFoodProductDetails('123'), { wrapper });

    expect(second.result.current.data).toEqual({ status: 'failure', code: '123' });
    expect(calls).toHaveLength(callsSoFar);
  });

  it('does not call a product missing while one provider could not be asked', async () => {
    behaviors.usda = 'offline';

    const { result } = renderHook(() => useFoodProductDetails('123'), {
      wrapper: createWrapper(),
    });

    await waitFor(() => expect(result.current.isLoadingError).toBe(true));
  });

  it('uses the provider that found the product although another is unreachable', async () => {
    behaviors = { openfood: 'offline', usda: 'found', musclog: 'missing' };

    const { result } = renderHook(() => useFoodProductDetails('123'), {
      wrapper: createWrapper(),
    });

    await waitFor(() => expect(result.current.data).toMatchObject({ source: 'usda' }));
    expect(countCalls('musclog')).toBe(0);
  });

  it('falls back to Musclog when the other two cannot answer', async () => {
    behaviors = { openfood: 'offline', usda: 500, musclog: 'found' };

    const { result } = renderHook(() => useFoodProductDetails('123'), {
      wrapper: createWrapper(),
    });

    await waitFor(() => expect(result.current.data).toMatchObject({ source: 'musclog' }));
  });

  it('aborts the requests in flight when the screen goes away', async () => {
    behaviors = { openfood: 'hang', usda: 'hang', musclog: 'hang' };

    const { unmount } = renderHook(() => useFoodProductDetails('123'), {
      wrapper: createWrapper(),
    });
    await waitFor(() => expect(calls).toHaveLength(2));
    unmount();

    expect(calls.map((call) => call.signal?.aborted)).toEqual([true, true]);
    await act(async () => {});
    expect(countCalls('musclog')).toBe(0);
  });

  it('does not retry when a timeout follows another provider error', async () => {
    jest.useFakeTimers();
    behaviors = { openfood: 'offline', usda: 'hang', musclog: 'missing' };

    const { result } = renderHook(() => useFoodProductDetails('123'), {
      wrapper: createWrapper(),
    });
    await act(() => jest.advanceTimersByTimeAsync(20_000));
    await act(() => jest.advanceTimersByTimeAsync(5_000));

    expect(result.current.isLoadingError).toBe(true);
    expect(countCalls('usda')).toBe(1);
    jest.useRealTimers();
  });

  it('gives up on a silent provider after 20 seconds without trying again', async () => {
    jest.useFakeTimers();
    mockFoodSearchSource = 'usda';
    behaviors.usda = 'hang';

    const { result } = renderHook(() => useFoodProductDetails('123'), {
      wrapper: createWrapper(),
    });
    await act(() => jest.advanceTimersByTimeAsync(20_000));
    await act(() => jest.advanceTimersByTimeAsync(5_000));

    expect(result.current.isLoadingError).toBe(true);
    expect(countCalls('usda')).toBe(1);
    jest.useRealTimers();
  });

  it('looks up a USDA id and reports an unreachable USDA as an error', async () => {
    behaviors.usda = 'offline';

    const { result } = renderHook(() => useFoodProductDetails(null, 42), {
      wrapper: createWrapper(),
    });

    await waitFor(() => expect(result.current.isLoadingError).toBe(true));
  });
});

describe('findAlternateBarcodeSource', () => {
  beforeEach(() => {
    calls = [];
    installFetch();
  });

  it('skips the current source and ignores a provider that is unreachable', async () => {
    behaviors = { openfood: 'found', usda: 'offline', musclog: 'missing' };

    await expect(findAlternateBarcodeSource('123', 'openfood')).resolves.toBeNull();
    expect(countCalls('openfood')).toBe(0);
  });
});
