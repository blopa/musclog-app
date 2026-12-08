/**
 * @jest-environment jsdom
 */

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import { act, createElement, type ReactNode } from 'react';

import {
  DEFAULT_FOOD_SEARCH_SOURCE,
  isFoodSourceEnabled,
  normalizeFoodSearchSource,
  setFoodSourceEnabled,
} from '@/constants/settings';
import { findAlternateBarcodeSource, useFoodProductDetails } from '@/hooks/useFoodProductDetails';

let mockFoodSearchSource = 'both';
const originalUsdaKey = process.env.EXPO_PUBLIC_USDA_API_KEY;
beforeEach(() => {
  process.env.EXPO_PUBLIC_USDA_API_KEY = 'test-key';
});
afterAll(() => {
  if (originalUsdaKey === undefined) delete process.env.EXPO_PUBLIC_USDA_API_KEY;
  else process.env.EXPO_PUBLIC_USDA_API_KEY = originalUsdaKey;
});

jest.mock('@/hooks/useSettings', () => ({
  useSettings: () => ({ foodSearchSource: mockFoodSearchSource }),
}));

type Provider = 'openfood' | 'usda' | 'musclog';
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

      expect(second.result.current.isLoadingError).toBe(false);
      expect(second.result.current.isLoading).toBe(true);
      await waitFor(() => expect(second.result.current.data?.status).toBe('success'));
    }
  );

  it('uses only the enabled providers in a combined selection', async () => {
    mockFoodSearchSource = 'openfood+musclog';
    const { result } = renderHook(() => useFoodProductDetails('123'), { wrapper: createWrapper() });
    await waitFor(() => expect(result.current.data?.status).toBe('failure'));
    expect(countCalls('openfood')).toBe(1);
    expect(countCalls('musclog')).toBe(1);
    expect(countCalls('usda')).toBe(0);
  });

  it('does not contact USDA without a key or when disabled for a direct ID', async () => {
    delete process.env.EXPO_PUBLIC_USDA_API_KEY;
    const { result } = renderHook(() => useFoodProductDetails(null, 42), {
      wrapper: createWrapper(),
    });
    await waitFor(() => expect(result.current.data?.status).toBe('failure'));
    expect(countCalls('usda')).toBe(0);
  });

  it('does not contact USDA for a direct ID when the source is disabled', async () => {
    mockFoodSearchSource = 'openfood';
    const { result } = renderHook(() => useFoodProductDetails(null, 42), {
      wrapper: createWrapper(),
    });
    await waitFor(() => expect(result.current.data?.status).toBe('failure'));
    expect(countCalls('usda')).toBe(0);
  });

  it('does not contact disabled alternate sources', async () => {
    await findAlternateBarcodeSource('123', 'openfood', 'openfood+musclog');
    expect(countCalls('usda')).toBe(0);
    expect(countCalls('musclog')).toBe(1);
  });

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

    await expect(findAlternateBarcodeSource('123', 'openfood', 'both')).resolves.toBeNull();
    expect(countCalls('openfood')).toBe(0);
  });
});

describe('food source selections', () => {
  it('preserves legacy choices and supports toggling every provider', () => {
    expect(
      ['openfood', 'usda', 'musclog'].map((source) =>
        isFoodSourceEnabled('both', source as 'openfood' | 'usda' | 'musclog')
      )
    ).toEqual([true, true, true]);
    expect(setFoodSourceEnabled('both', 'usda', false)).toBe('["openfood","musclog"]');
    expect(setFoodSourceEnabled('openfood+musclog', 'openfood', false)).toBe('["musclog"]');
    expect(setFoodSourceEnabled('musclog', 'musclog', false)).toBe('[]');
    expect(setFoodSourceEnabled('none', 'usda', true)).toBe('["usda"]');
    expect(setFoodSourceEnabled('usda', 'openfood', true)).toBe('["openfood","usda"]');
    expect(setFoodSourceEnabled('openfood+usda', 'musclog', true)).toBe(DEFAULT_FOOD_SEARCH_SOURCE);
    expect(isFoodSourceEnabled('["openfood","musclog"]', 'usda')).toBe(false);
  });

  it('normalizes saved selections and rejects malformed values', () => {
    expect(normalizeFoodSearchSource(null)).toBe(DEFAULT_FOOD_SEARCH_SOURCE);
    expect(normalizeFoodSearchSource('both')).toBe('["openfood","usda","musclog"]');
    expect(normalizeFoodSearchSource('none')).toBe('[]');
    expect(normalizeFoodSearchSource('usda+musclog')).toBe('["usda","musclog"]');
    expect(normalizeFoodSearchSource('["musclog","openfood","musclog"]')).toBe(
      '["openfood","musclog"]'
    );
    expect(normalizeFoodSearchSource('openfood+unknown')).toBe('[]');
    expect(normalizeFoodSearchSource('["openfood",')).toBe('[]');
    expect(normalizeFoodSearchSource('["openfood",1]')).toBe('[]');
  });
});
