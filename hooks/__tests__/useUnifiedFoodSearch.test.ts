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

let mockLocalFoods: Array<Record<string, unknown>> = [];

jest.mock('@/hooks/useFoods', () => {
  return {
    useFoods: () => ({
      foods: mockLocalFoods,
      isLoading: false,
      loadMore: jest.fn(),
      hasMore: false,
      isLoadingMore: false,
    }),
  };
});

const CNF_PRODUCT = {
  source: 'cnf' as const,
  foodCode: 7215,
  name: 'Apple, Granny Smith, raw, with skin',
  groupName: 'Fruits',
  comment: '',
  nutrition: { calories: 58, protein: 0.44, carbs: 13.61, fat: 0.19, fiber: 2.8 },
  measures: [],
};

const DEFAULT_CNF_STATE = {
  products: [],
  total: 0,
  hasMore: false,
  status: 'off',
  loadMore: jest.fn(),
};

let mockCnfState: Record<string, unknown> = { ...DEFAULT_CNF_STATE };

jest.mock('@/hooks/useCnfSearch', () => ({
  useCnfSearch: (args: { enabled: boolean }) => mockUseCnfSearch(args),
}));

const mockUseCnfSearch = jest.fn((_args: { enabled: boolean }) => mockCnfState);

type PendingRequest = {
  url: string;
  signal?: AbortSignal;
  respond: (name: string) => void;
  respondEmpty: () => void;
  fail: (message?: string) => void;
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
                foods: [{ fdcId: 1, description: name, foodNutrients: [] }],
              }),
            }),
          respondEmpty: () =>
            resolve({
              ok: true,
              status: 200,
              json: async () => ({
                products: [],
                foods: [],
              }),
            }),
          fail: (message = 'network error') => reject(new Error(message)),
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
    mockLocalFoods = [];
    mockCnfState = { ...DEFAULT_CNF_STATE };
    mockUseCnfSearch.mockClear();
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

  it('resets isLoadingMoreAPI when loadMoreAPI finishes with empty results or error', async () => {
    mockFoodSearchSource = 'openfood';
    const { result } = renderSearch('oats');
    await waitFor(() => expect(requests).toHaveLength(1));

    await act(async () => requests[0].respond('Oats 1'));
    await waitFor(() => expect(result.current.resultsBySource.api).toHaveLength(1));

    await act(async () => result.current.loadMoreAPI());
    expect(result.current.isLoadingMoreAPI).toBe(true);
    await waitFor(() => expect(requests).toHaveLength(2));

    await act(async () => requests[1].respondEmpty());
    await waitFor(() => expect(result.current.isLoadingMoreAPI).toBe(false));

    await act(async () => result.current.loadMoreAPI());
    expect(result.current.isLoadingMoreAPI).toBe(true);
    await waitFor(() => expect(requests).toHaveLength(3));

    await act(async () => requests[2].fail('timeout'));
    await waitFor(() => expect(result.current.isLoadingMoreAPI).toBe(false));
  });

  it('resets isLoadingMoreUSDA when loadMoreUSDA finishes with empty results or error', async () => {
    mockFoodSearchSource = 'usda';
    const { result } = renderSearch('oats');
    await waitFor(() => expect(requests).toHaveLength(1));

    await act(async () => requests[0].respond('Oats USDA'));
    await waitFor(() => expect(result.current.resultsBySource.usda).toHaveLength(1));

    await act(async () => result.current.loadMoreUSDA());
    expect(result.current.isLoadingMoreUSDA).toBe(true);
    await waitFor(() => expect(requests).toHaveLength(2));

    await act(async () => requests[1].respondEmpty());
    await waitFor(() => expect(result.current.isLoadingMoreUSDA).toBe(false));

    await act(async () => result.current.loadMoreUSDA());
    expect(result.current.isLoadingMoreUSDA).toBe(true);
    await waitFor(() => expect(requests).toHaveLength(3));

    await act(async () => requests[2].fail('timeout'));
    await waitFor(() => expect(result.current.isLoadingMoreUSDA).toBe(false));
  });
});

describe('Canadian Nutrient File', () => {
  beforeEach(() => {
    requests = [];
    mockLocalFoods = [];
    mockCnfState = { ...DEFAULT_CNF_STATE };
    mockUseCnfSearch.mockClear();
    installFetch();
  });

  it('shows CNF results offline with cnf:<code> ids and never calls the network', async () => {
    mockFoodSearchSource = '["cnf"]';
    mockCnfState = { ...DEFAULT_CNF_STATE, products: [CNF_PRODUCT], status: 'ready' };

    const { result } = renderSearch('apple');
    await waitFor(() => expect(result.current.resultsBySource.cnf).toHaveLength(1));

    const [cnfResult] = result.current.resultsBySource.cnf;
    expect(cnfResult.id).toBe('cnf:7215');
    expect(cnfResult.source).toBe('cnf');
    expect(global.fetch).not.toHaveBeenCalled();
  });

  it('disables the CNF search when the provider is off', async () => {
    mockFoodSearchSource = '["openfood"]';

    renderSearch('apple');

    await waitFor(() =>
      expect(mockUseCnfSearch).toHaveBeenLastCalledWith(expect.objectContaining({ enabled: false }))
    );
  });

  it('hides a CNF result already saved as a local food with the same externalId and keeps the others', async () => {
    mockFoodSearchSource = '["cnf"]';
    mockLocalFoods = [
      {
        id: 'local-1',
        name: 'My apple',
        externalId: 'cnf:7215',
        calories: 58,
        protein: 0.4,
        carbs: 13.6,
        fat: 0.2,
        fiber: 2.8,
      },
    ];
    mockCnfState = {
      ...DEFAULT_CNF_STATE,
      products: [CNF_PRODUCT, { ...CNF_PRODUCT, foodCode: 9999, name: 'Apple, Gala, raw' }],
      status: 'ready',
    };

    const { result } = renderSearch('apple');
    await waitFor(() => expect(result.current.resultsBySource.cnf).toHaveLength(1));

    expect(result.current.resultsBySource.cnf.map((food) => food.id)).toEqual(['cnf:9999']);
  });

  it('passes the catalogue status through', async () => {
    mockFoodSearchSource = '["cnf"]';
    mockCnfState = { ...DEFAULT_CNF_STATE, status: 'notInstalled' };

    const { result } = renderSearch('apple');
    await waitFor(() => expect(result.current.cnfStatus).toBe('notInstalled'));
  });

  it('is an initial load while the catalogue loads and is not once it is ready', async () => {
    mockFoodSearchSource = '["cnf"]';
    mockCnfState = { ...DEFAULT_CNF_STATE, status: 'loading' };

    const { result, rerender } = renderSearch('apple');
    await waitFor(() => expect(result.current.cnfStatus).toBe('loading'));
    expect(result.current.isInitialLoad).toBe(true);

    mockCnfState = { ...DEFAULT_CNF_STATE, status: 'ready' };
    rerender({ searchTerm: 'apple' });
    await waitFor(() => expect(result.current.cnfStatus).toBe('ready'));
    expect(result.current.isInitialLoad).toBe(false);
  });

  it('keeps Open Food Facts results alongside CNF results', async () => {
    mockFoodSearchSource = '["openfood","cnf"]';
    mockCnfState = { ...DEFAULT_CNF_STATE, products: [CNF_PRODUCT], status: 'ready' };

    const { result } = renderSearch('apple');
    await waitFor(() => expect(requests).toHaveLength(1));

    await act(async () => requests[0].respond('Apple Juice'));
    await waitFor(() =>
      expect(result.current.resultsBySource.api.map((food) => food.name)).toEqual(['Apple Juice'])
    );
    expect(result.current.resultsBySource.cnf.map((food) => food.id)).toEqual(['cnf:7215']);
  });
});
