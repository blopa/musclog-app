/**
 * @jest-environment jsdom
 */

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import { act, createElement, type ReactNode } from 'react';

import { useUnifiedFoodSearch } from '@/hooks/useUnifiedFoodSearch';

let mockFoodSearchSource = 'openfood';
const originalUsdaKey = process.env.EXPO_PUBLIC_USDA_API_KEY;
beforeEach(() => {
  process.env.EXPO_PUBLIC_USDA_API_KEY = 'test-key';
});
afterAll(() => {
  if (originalUsdaKey === undefined) delete process.env.EXPO_PUBLIC_USDA_API_KEY;
  else process.env.EXPO_PUBLIC_USDA_API_KEY = originalUsdaKey;
});

jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

jest.mock('@/lang/lang', () => ({
  __esModule: true,
  default: { t: (key: string) => key, language: 'en-US', resolvedLanguage: 'en-US' },
}));

jest.mock('@/hooks/useSettings', () => ({
  useSettings: () => ({ units: 'metric', foodSearchSource: mockFoodSearchSource }),
}));

jest.mock('@/hooks/useEnergyUnit', () => ({
  useEnergyUnit: () => ({ energyUnit: 'kcal', formatEnergyWithUnit: String }),
}));

jest.mock('@/hooks/useFoods', () => {
  const foods: never[] = [];
  return {
    useFoods: () => ({
      foods,
      isLoading: false,
      loadMore: jest.fn(),
      hasMore: false,
      isLoadingMore: false,
    }),
  };
});

type PendingRequest = {
  url: string;
  signal?: AbortSignal;
  respond: (name: string) => void;
};

let requests: PendingRequest[] = [];

function installFetch() {
  global.fetch = jest.fn(
    (url: string, init?: { signal?: AbortSignal }) =>
      new Promise((resolve, reject) => {
        init?.signal?.addEventListener('abort', () =>
          reject(Object.assign(new Error('aborted'), { name: 'AbortError' }))
        );
        requests.push({
          url,
          signal: init?.signal,
          respond: (name) =>
            resolve({
              ok: true,
              status: 200,
              json: async () => ({
                products: [
                  {
                    code: name,
                    product_name: name,
                    nutriments: { 'energy-kcal_100g': 100, proteins_100g: 10 },
                  },
                ],
                foods: [],
              }),
            }),
        });
      })
  ) as unknown as typeof fetch;
}

function renderSearch(initialTerm: string) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const wrapper = ({ children }: { children: ReactNode }) =>
    createElement(QueryClientProvider, { client }, children);

  return renderHook(
    ({ searchTerm }: { searchTerm: string }) => useUnifiedFoodSearch({ searchTerm, debounceMs: 0 }),
    { initialProps: { searchTerm: initialTerm }, wrapper }
  );
}

describe('useUnifiedFoodSearch', () => {
  beforeEach(() => {
    requests = [];
    mockFoodSearchSource = 'openfood';
    installFetch();
  });

  it('searches again for a term the user typed past before it answered', async () => {
    const { result, rerender } = renderSearch('chick');
    await waitFor(() => expect(requests).toHaveLength(1));

    rerender({ searchTerm: 'chicken' });
    await waitFor(() => expect(requests).toHaveLength(2));
    expect(requests[0].signal?.aborted).toBe(true);

    rerender({ searchTerm: 'chick' });
    await waitFor(() => expect(requests).toHaveLength(3));

    await act(async () => requests[2].respond('Chickpeas'));
    await waitFor(() =>
      expect(result.current.resultsBySource.api.map((food) => food.name)).toEqual(['Chickpeas'])
    );
  });

  it('cancelSearch aborts both providers and leaves nothing cached for the term', async () => {
    mockFoodSearchSource = 'both';
    const { result, rerender } = renderSearch('oats');
    await waitFor(() => expect(requests).toHaveLength(2));

    await act(async () => result.current.cancelSearch());
    expect(requests.map((request) => request.signal?.aborted)).toEqual([true, true]);

    rerender({ searchTerm: '' });
    rerender({ searchTerm: 'oats' });
    await waitFor(() => expect(requests).toHaveLength(4));
  });

  it('aborts the request in flight when the screen goes away', async () => {
    const { unmount } = renderSearch('rice');
    await waitFor(() => expect(requests).toHaveLength(1));

    unmount();

    expect(requests[0].signal?.aborted).toBe(true);
  });
});
