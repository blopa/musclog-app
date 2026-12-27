import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { isFoodSourceEnabled } from '@/constants/settings';
import type Food from '@/database/models/Food';
import { type FoodLabels } from '@/database/models/Food';
import {
  MappedNutriments,
  SearchResultProduct,
  SuccessFoodProductState,
} from '@/types/openFoodFacts';
import { mapCnfProductToUnified } from '@/utils/cnf/cnfMapper';
import type { CnfSourceStatus } from '@/utils/cnf/cnfStatus';
import type { CnfProduct } from '@/utils/cnf/cnfTypes';
import { per100gDisplayAmount } from '@/utils/foodDescriptionAmount';
import { foodOriginLabelKey } from '@/utils/foodOriginLabel';
import { resolveRoundedPer100gCaloriesForDisplay } from '@/utils/inferCaloriesFromMacros';
import { getNutrimentsWithFallback, mapOpenFoodFactsProduct } from '@/utils/openFoodFactsMapper';
import { getProductName } from '@/utils/productName';
import { getMassUnit, getMassUnitI18nKey } from '@/utils/units';
import { mapUSDAFoodToUnified, type USDAFood } from '@/utils/usdaMapper';

import { useCnfSearch } from './useCnfSearch';
import { useEnergyUnit } from './useEnergyUnit';
import { useFoods } from './useFoods';
import { useSettings } from './useSettings';

export type UnifiedFoodResult = {
  id: string;
  name: string;
  description: string;
  brand?: string;
  category?: string;
  originSource?: string;
  imageUrl?: string;
  serving_size?: string;
  nutriments?: SuccessFoodProductState['product']['nutriments'] | MappedNutriments;
  nutriments_estimated?: SuccessFoodProductState['product']['nutriments'] | MappedNutriments;
  calories?: number;
  protein?: number;
  carbs?: number;
  fat?: number;
  fiber?: number;
  source: 'local' | 'openfood' | 'usda' | 'foundation' | 'cnf';
  nutriscore?: string;
  ecoscore?: string;
  novaGroup?: number;
  labels?: FoodLabels;
  _raw?: Food | Record<string, unknown> | SearchResultProduct | USDAFood | CnfProduct;
};

export interface UseUnifiedFoodSearchProps {
  searchTerm: string;
  enabled?: boolean;
  includeLocal?: boolean;
  includeAPI?: boolean;
  localLimit?: number;
  apiLimit?: number;
  usdaLimit?: number;
  cnfLimit?: number;
  debounceMs?: number;
}

export function useUnifiedFoodSearch({
  searchTerm,
  enabled = true,
  includeLocal = true,
  includeAPI = true,
  localLimit = 10,
  apiLimit = 20,
  usdaLimit = 20,
  cnfLimit = 10,
  debounceMs = 300,
}: UseUnifiedFoodSearchProps) {
  const { t } = useTranslation();
  const { units, foodSearchSource } = useSettings();
  const { formatEnergyWithUnit, energyUnit } = useEnergyUnit();
  const [debouncedSearchTerm, setDebouncedSearchTerm] = useState(searchTerm);
  const [apiCompleted, setApiCompleted] = useState(false);
  const [firstResolvedApi, setFirstResolvedApi] = useState<'openfood' | 'usda' | null>(null);
  const queryClient = useQueryClient();
  const prevDebouncedRef = useRef(searchTerm.trim());
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [apiOffset, setApiOffset] = useState(0);
  const [isLoadingMoreAPI, setIsLoadingMoreAPI] = useState(false);
  const [accumulatedApiResults, setAccumulatedApiResults] = useState<SearchResultProduct[]>([]);

  const [usdaOffset, setUsdaOffset] = useState(0);
  const [isLoadingMoreUSDA, setIsLoadingMoreUSDA] = useState(false);
  const [accumulatedUsdaResults, setAccumulatedUsdaResults] = useState<USDAFood[]>([]);
  const [usdaCompleted, setUsdaCompleted] = useState(false);

  const includeOpenFood = isFoodSourceEnabled(foodSearchSource, 'openfood');
  const includeUSDA =
    !!process.env.EXPO_PUBLIC_USDA_API_KEY && isFoodSourceEnabled(foodSearchSource, 'usda');
  const includeCnf = includeAPI && isFoodSourceEnabled(foodSearchSource, 'cnf');

  useEffect(() => {
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }

    if (!searchTerm || searchTerm.trim().length < 2) {
      prevDebouncedRef.current = '';
      const resetSearch = () => {
        setDebouncedSearchTerm('');
        setApiCompleted(false);
        setUsdaCompleted(false);
        setFirstResolvedApi(null);
        setApiOffset(0);
        setUsdaOffset(0);
        setAccumulatedApiResults([]);
        setAccumulatedUsdaResults([]);
      };

      // eslint-disable-next-line local/no-set-state-in-effect-wrapper, react-you-might-not-need-an-effect/no-adjust-state-on-prop-change -- the empty-term reset must happen synchronously with the timer clearing above; the same state is also written from the debounce timer
      resetSearch();
      return;
    }

    debounceTimerRef.current = setTimeout(() => {
      const trimmed = searchTerm.trim();
      const didChange = trimmed !== prevDebouncedRef.current;
      prevDebouncedRef.current = trimmed;
      setDebouncedSearchTerm(trimmed);

      if (didChange) {
        setApiCompleted(false);
        setUsdaCompleted(false);
        setFirstResolvedApi(null);
        setApiOffset(0);
        setUsdaOffset(0);
        setAccumulatedApiResults([]);
        setAccumulatedUsdaResults([]);
      }
    }, debounceMs);

    return () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
    };
  }, [searchTerm, debounceMs]);

  const triggerNow = useCallback(() => {
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }

    const trimmed = searchTerm.trim();
    if (!trimmed || trimmed.length < 2) {
      return;
    }

    const didChange = trimmed !== prevDebouncedRef.current;
    prevDebouncedRef.current = trimmed;
    setDebouncedSearchTerm(trimmed);
    if (didChange) {
      setApiCompleted(false);
      setUsdaCompleted(false);
      setIsLoadingMoreAPI(false);
      setIsLoadingMoreUSDA(false);
      setFirstResolvedApi(null);
      setApiOffset(0);
      setUsdaOffset(0);
      setAccumulatedApiResults([]);
      setAccumulatedUsdaResults([]);
    }
  }, [searchTerm]);

  const {
    foods: localFoods,
    isLoading: isLoadingLocal,
    loadMore: loadMoreFoods,
    hasMore: hasMoreFoods,
    isLoadingMore: isLoadingMoreFoods,
  } = useFoods({
    mode: 'search',
    searchTerm: includeLocal ? debouncedSearchTerm : '',
    visible: enabled && includeLocal,
    enableReactivity: true,
    initialLimit: localLimit,
    batchSize: localLimit,
  });

  const {
    data: apiPageResults = [],
    isLoading: isLoadingAPI,
    error: apiError,
    isSuccess: isApiSuccess,
    refetch: retryAPI,
  } = useQuery({
    queryKey: ['food-search-api', debouncedSearchTerm, apiOffset],
    // Reading `signal` is what lets the library cancel a request nobody is waiting for. A cancelled
    // request must reject: anything it returns is cached as the answer for its term.
    queryFn: async ({ signal }) => {
      if (!includeAPI || !debouncedSearchTerm || debouncedSearchTerm.length < 2) {
        return [];
      }

      // Languages supported by OFF with significant product data.
      // Full taxonomy: https://github.com/openfoodfacts/openfoodfacts-server/blob/645053e9b62ac25b23e061d522de950309be2c4b/taxonomies/languages.txt
      const supportedLangs = [
        'ar',
        'bg',
        'bn',
        'ca',
        'cs',
        'da',
        'de',
        'el',
        'en',
        'es',
        'et',
        'fa',
        'fi',
        'fr',
        'he',
        'hr',
        'hu',
        'hy',
        'id',
        'it',
        'ja',
        'ka',
        'kk',
        'ko',
        'lt',
        'lv',
        'mk',
        'ms',
        'nb',
        'nl',
        'pl',
        'pt',
        'ro',
        'ru',
        'sk',
        'sl',
        'sq',
        'sr',
        'sv',
        'ta',
        'th',
        'tr',
        'uk',
        'ur',
        'uz',
        'vi',
        'xx',
        'zh',
      ];

      const localizedFields = supportedLangs
        .flatMap((lang) => [`product_name_${lang}`, `generic_name_${lang}`])
        .join(',');

      // v2 API doesn't support text search, so we use the v1 search endpoint directly
      const url = `https://world.openfoodfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(debouncedSearchTerm)}&json=1&page_size=${apiLimit}&page=${Math.floor(apiOffset / apiLimit) + 1}&fields=code,product_name,brands,generic_name,nutriments,serving_size,categories,image_url,image_small_url,nutriscore_grade,ecoscore_grade,nova_group,labels_tags,ingredients_analysis_tags,${localizedFields}`;

      const response = await fetch(url, { signal });

      if (!response.ok) {
        throw new Error('Failed to fetch from Open Food Facts');
      }

      const result = await response.json();

      if (!result.products || result.products.length === 0) {
        return [];
      }

      const products: SearchResultProduct[] = result.products.filter(
        (product: SearchResultProduct) => getProductName(product).found
      );

      return products;
    },
    enabled:
      enabled &&
      includeAPI &&
      includeOpenFood &&
      Boolean(debouncedSearchTerm && debouncedSearchTerm.length >= 2),
    staleTime: 1000 * 60 * 5,
  });

  const {
    data: usdaPageResults = [],
    isLoading: isLoadingUSDA,
    error: usdaError,
    isSuccess: isUsdaSuccess,
    refetch: retryUSDA,
  } = useQuery({
    queryKey: ['food-search-usda', debouncedSearchTerm, usdaOffset],
    queryFn: async ({ signal }) => {
      if (!includeAPI || !includeUSDA || !debouncedSearchTerm || debouncedSearchTerm.length < 2) {
        return [];
      }

      const apiKey = process.env.EXPO_PUBLIC_USDA_API_KEY || '';
      const pageNumber = Math.floor(usdaOffset / usdaLimit) + 1;
      const url = `https://api.nal.usda.gov/fdc/v1/foods/search?query=${encodeURIComponent(debouncedSearchTerm)}&pageSize=${usdaLimit}&pageNumber=${pageNumber}&api_key=${apiKey}`;

      const response = await fetch(url, { signal });

      if (!response.ok) {
        throw new Error('Failed to fetch from USDA');
      }

      const result = await response.json();
      return result.foods || [];
    },
    enabled:
      enabled &&
      includeAPI &&
      includeUSDA &&
      Boolean(debouncedSearchTerm && debouncedSearchTerm.length >= 2),
    staleTime: 1000 * 60 * 5,
  });

  useEffect(() => {
    const updateApiResults = () => {
      if (isApiSuccess && apiPageResults.length > 0) {
        if (apiOffset === 0) {
          setAccumulatedApiResults(apiPageResults);
          setFirstResolvedApi((prev) => prev ?? 'openfood');
        } else {
          setAccumulatedApiResults((prev) => [...prev, ...apiPageResults]);
        }
      }

      if ((isApiSuccess || apiError) && !isLoadingAPI) {
        setApiCompleted(true);
        setIsLoadingMoreAPI(false);
      }
    };

    // eslint-disable-next-line local/no-set-state-in-effect-wrapper, react-you-might-not-need-an-effect/no-derived-state -- pages accumulate across fetches (append, not derivable from the current query result) and the effect also runs on offset changes
    updateApiResults();
  }, [isApiSuccess, apiError, apiPageResults, apiOffset, isLoadingAPI]);

  useEffect(() => {
    const updateUsdaResults = () => {
      if (isUsdaSuccess && usdaPageResults.length > 0) {
        if (usdaOffset === 0) {
          setAccumulatedUsdaResults(usdaPageResults);
          setFirstResolvedApi((prev) => prev ?? 'usda');
        } else {
          setAccumulatedUsdaResults((prev) => [...prev, ...usdaPageResults]);
        }
      }

      if ((isUsdaSuccess || usdaError) && !isLoadingUSDA) {
        setUsdaCompleted(true);
        setIsLoadingMoreUSDA(false);
      }
    };

    // eslint-disable-next-line local/no-set-state-in-effect-wrapper, react-you-might-not-need-an-effect/no-derived-state -- pages accumulate across fetches (append, not derivable from the current query result) and the effect also runs on offset changes
    updateUsdaResults();
  }, [isUsdaSuccess, usdaError, usdaPageResults, usdaOffset, isLoadingUSDA]);

  const cnfSearch = useCnfSearch({
    searchTerm: debouncedSearchTerm,
    enabled: enabled && includeCnf,
    pageSize: cnfLimit,
  });

  const localResults = useMemo(() => {
    if (!includeLocal) {
      return [];
    }

    return localFoods.map((food) => {
      const massUnit = getMassUnit(units);
      const displayAmount = per100gDisplayAmount(units);

      const displayCalories = resolveRoundedPer100gCaloriesForDisplay({
        calories: food.calories,
        protein: food.protein,
        carbs: food.carbs,
        fat: food.fat,
        fiber: food.fiber,
      });

      return {
        id: food.id,
        name: food.name,
        description: t('food.descriptionFormat', {
          brand: food.brand || t(foodOriginLabelKey(food.source)),
          calories: formatEnergyWithUnit(displayCalories),
          amount: displayAmount,
          unit: t(getMassUnitI18nKey(units)),
        }),
        brand: food.brand,
        imageUrl: food.imageUrl,
        serving_size: `100 ${massUnit}`,
        calories: displayCalories > 0 ? displayCalories : food.calories,
        protein: food.protein,
        carbs: food.carbs,
        fat: food.fat,
        fiber: food.fiber,
        source: 'local' as const,
        originSource: food.source,
        _raw: food,
      };
    });
  }, [localFoods, includeLocal, units, t, formatEnergyWithUnit]);

  const apiResultsFormatted = useMemo(() => {
    if (!includeAPI || !includeOpenFood) {
      return [];
    }

    return accumulatedApiResults
      .map((product) => {
        const nutriments = getNutrimentsWithFallback(product);
        if (!nutriments) {
          return null;
        }

        return mapOpenFoodFactsProduct(product, units, energyUnit);
      })
      .filter((product) => product) as UnifiedFoodResult[];
  }, [accumulatedApiResults, includeAPI, includeOpenFood, units, energyUnit]);

  const usdaResultsFormatted = useMemo(() => {
    if (!includeAPI || !includeUSDA) {
      return [];
    }

    return accumulatedUsdaResults.map((food) => mapUSDAFoodToUnified(food, units, energyUnit));
  }, [accumulatedUsdaResults, includeAPI, includeUSDA, units, energyUnit]);

  const cnfResultsFormatted = useMemo(() => {
    const savedExternalIds = new Set(
      localFoods.flatMap((food) => (food.externalId ? [food.externalId] : []))
    );

    return cnfSearch.products
      .map((product) => mapCnfProductToUnified(product, units, energyUnit))
      .filter((result) => !savedExternalIds.has(result.id));
  }, [cnfSearch.products, localFoods, units, energyUnit]);

  const combinedResults = useMemo(() => {
    if (!debouncedSearchTerm || debouncedSearchTerm.length < 2) {
      return [];
    }

    const allResults = [
      ...localResults,
      ...cnfResultsFormatted,
      ...apiResultsFormatted,
      ...usdaResultsFormatted,
    ];

    const seenBarcodes = new Set<string>();
    const seenNames = new Set<string>();

    return allResults.filter((result) => {
      const barcode = result.id;
      const normalizedName = (result.name ?? '').toLowerCase().trim();

      if (barcode) {
        if (seenBarcodes.has(barcode)) {
          return false;
        }

        seenBarcodes.add(barcode);
        return true;
      }

      if (seenNames.has(normalizedName)) {
        return false;
      }

      seenNames.add(normalizedName);
      return true;
    });
  }, [
    debouncedSearchTerm,
    localResults,
    cnfResultsFormatted,
    apiResultsFormatted,
    usdaResultsFormatted,
  ]);

  const resultsBySource = useMemo(
    () => ({
      all: combinedResults,
      local: localResults,
      api: apiResultsFormatted,
      usda: usdaResultsFormatted,
      cnf: cnfResultsFormatted,
    }),
    [combinedResults, localResults, apiResultsFormatted, usdaResultsFormatted, cnfResultsFormatted]
  );

  const loadMoreLocal = useCallback(async () => {
    if (isLoadingMoreFoods) {
      return;
    }

    await loadMoreFoods();
  }, [isLoadingMoreFoods, loadMoreFoods]);

  const loadMoreAPI = useCallback(async () => {
    if (isLoadingMoreAPI) {
      return;
    }

    setIsLoadingMoreAPI(true);
    setApiOffset((prev) => prev + apiLimit);
  }, [isLoadingMoreAPI, apiLimit]);

  const loadMoreUSDA = useCallback(async () => {
    if (isLoadingMoreUSDA) {
      return;
    }

    setIsLoadingMoreUSDA(true);
    setUsdaOffset((prev) => prev + usdaLimit);
  }, [isLoadingMoreUSDA, usdaLimit]);

  const hasMoreLocal = hasMoreFoods;
  const hasMoreAPI = apiPageResults.length === apiLimit;
  const hasMoreUSDA = usdaPageResults.length === usdaLimit;

  const isLoading = isLoadingLocal;
  const isApiLoading = isLoadingAPI || isLoadingUSDA;
  const hasApiResults =
    apiResultsFormatted.length > 0 ||
    usdaResultsFormatted.length > 0 ||
    cnfResultsFormatted.length > 0;
  const cnfStatus: CnfSourceStatus = cnfSearch.status;

  const cancelSearch = useCallback(() => {
    void queryClient.cancelQueries({ queryKey: ['food-search-api'] });
    void queryClient.cancelQueries({ queryKey: ['food-search-usda'] });
  }, [queryClient]);

  return {
    results: combinedResults,
    resultsBySource,
    isLoading,
    isLoadingLocal,
    isLoadingAPI: isApiLoading,
    apiCompleted,
    usdaCompleted,
    apiError,
    usdaError,
    error: apiError || usdaError,
    hasResults: combinedResults.length > 0,
    localCount: localResults.length,
    apiCount: apiResultsFormatted.length + usdaResultsFormatted.length + cnfResultsFormatted.length,
    totalCount: combinedResults.length,
    hasLocalResults: localResults.length > 0,
    hasApiResults,
    isInitialLoad:
      (isLoadingLocal ||
        (includeOpenFood && !apiCompleted) ||
        (includeUSDA && !usdaCompleted) ||
        cnfStatus === 'checking' ||
        cnfStatus === 'loading') &&
      combinedResults.length === 0,
    hasMoreLocal,
    hasMoreAPI,
    hasMoreUSDA,
    hasMoreCnf: cnfSearch.hasMore,
    loadMoreCnf: cnfSearch.loadMore,
    cnfStatus,
    isLoadingMoreLocal: isLoadingMoreFoods,
    isLoadingMoreAPI,
    isLoadingMoreUSDA,
    loadMoreLocal,
    loadMoreAPI,
    loadMoreUSDA,
    firstResolvedApi,
    retryAPI,
    retryUSDA,
    cancelSearch,
    triggerNow,
  };
}
