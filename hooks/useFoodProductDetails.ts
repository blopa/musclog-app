import { useQuery } from '@tanstack/react-query';

import type { FoodSearchSource } from '@/constants/settings';
import { isSuccessStatus } from '@/types/guards/openFoodFacts';
import type { ProductState } from '@/types/openFoodFacts';
import {
  areCoreMacrosEffectivelyZero,
  type BarcodeNutritionSource,
  type ExternalFoodProductSource,
  parseCoreMacrosFromAlternateSource,
  type ProductDetailsQueryData,
} from '@/utils/externalFoodProduct';
import type { MusclogProduct } from '@/utils/musclogProduct';
import type { USDAFood } from '@/utils/usdaMapper';

import { useSettings } from './useSettings';

/**
 * WORKAROUND: We do not use @openfoodfacts/openfoodfacts-nodejs for product-by-barcode
 * on React Native because it hangs on Android.
 *
 * That client uses openapi-fetch, which calls fetch(new Request(url, init)). On Android,
 * that path has historically been problematic, so we stick to direct URL fetch calls here.
 * See: https://github.com/expo/expo/issues/43193 (and related Request/URL input handling).
 *
 * Once the Request-based path is fully reliable on Android, we can switch back to:
 * new OpenFoodFacts(fetch).getProductV3(barcode) and remove fetchProductByBarcode below.
 */
const OFF_API_BASE = 'https://world.openfoodfacts.org';
const PRODUCT_V3_PATH = '/api/v3/product';
const REQUEST_TIMEOUT_MS = 20_000;

class ProductLookupTimeoutError extends Error {
  constructor() {
    super('Product lookup timed out');
    this.name = 'ProductLookupTimeoutError';
  }
}

/**
 * A provider's answer, or null when it says it does not have the product (404). Everything else
 * (offline, timeout, rate limit, server error) throws, so it is never cached as an answer.
 */
async function fetchProductJson<T>(url: string, signal?: AbortSignal): Promise<T | null> {
  const controller = new AbortController();
  const abort = () => controller.abort();
  let timedOut = false;
  const timeoutId = setTimeout(() => {
    timedOut = true;
    abort();
  }, REQUEST_TIMEOUT_MS);
  signal?.addEventListener('abort', abort, { once: true });
  if (signal?.aborted) {
    abort();
  }

  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });

    if (res.status === 404) {
      return null;
    }

    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }

    return (await res.json()) as T;
  } catch (error) {
    throw timedOut ? new ProductLookupTimeoutError() : error;
  } finally {
    clearTimeout(timeoutId);
    signal?.removeEventListener('abort', abort);
  }
}

export async function fetchOFFProductByBarcode(
  barcode: string,
  signal?: AbortSignal
): Promise<ProductState | null> {
  const url = `${OFF_API_BASE}${PRODUCT_V3_PATH}/${encodeURIComponent(barcode)}`;
  const data = await fetchProductJson<ProductState>(url, signal);
  return data && isSuccessStatus(data.status) ? data : null;
}

export async function fetchUSDAProductByBarcode(
  barcode: string,
  signal?: AbortSignal
): Promise<USDAFood | null> {
  const apiKey = process.env.EXPO_PUBLIC_USDA_API_KEY || '';
  const url = `https://api.nal.usda.gov/fdc/v1/foods/search?query=${encodeURIComponent(barcode)}&pageSize=1&api_key=${apiKey}`;
  const data = await fetchProductJson<{ foods?: USDAFood[] }>(url, signal);
  return data?.foods?.[0] ?? null;
}

export async function fetchMusclogProductByBarcode(
  barcode: string,
  signal?: AbortSignal
): Promise<MusclogProduct | null> {
  const url = `https://api.musclog.app/barcodes/${encodeURIComponent(barcode)}.json`;
  return fetchProductJson<MusclogProduct>(url, signal);
}

export async function fetchUSDAProductById(
  fdcId: string | number,
  signal?: AbortSignal
): Promise<USDAFood | null> {
  const apiKey = process.env.EXPO_PUBLIC_USDA_API_KEY || '';
  const url = `https://api.nal.usda.gov/fdc/v1/food/${fdcId}?api_key=${apiKey}`;
  return fetchProductJson<USDAFood>(url, signal);
}

type BarcodeLookup = (
  barcode: string,
  signal?: AbortSignal
) => Promise<ProductDetailsQueryData | null>;

/** One lookup per provider: the product, null when the provider lacks it, or a throw. */
const BARCODE_LOOKUPS: Record<ExternalFoodProductSource, BarcodeLookup> = {
  openfood: fetchOFFProductByBarcode,
  usda: async (barcode, signal) => {
    const product = await fetchUSDAProductByBarcode(barcode, signal);
    return product ? { status: 'success', product, source: 'usda' } : null;
  },
  musclog: async (barcode, signal) => {
    const product = await fetchMusclogProductByBarcode(barcode, signal);
    return product ? { status: 'success', product, source: 'musclog' } : null;
  },
};

/**
 * Asks the sources in parallel. The first to find the product wins and the others are aborted.
 * Null when every source answered that it lacks it; throws when none found it and one failed.
 */
async function firstFoundProduct(
  sources: ExternalFoodProductSource[],
  barcode: string,
  signal: AbortSignal
): Promise<ProductDetailsQueryData | null> {
  const controllers = sources.map(() => new AbortController());
  const abortAll = () => controllers.forEach((controller) => controller.abort());
  signal.addEventListener('abort', abortAll, { once: true });
  const failures: unknown[] = [];

  try {
    return await Promise.any(
      sources.map(async (source, index) => {
        const found = await BARCODE_LOOKUPS[source](barcode, controllers[index].signal).catch(
          (error: unknown) => {
            failures.push(error);
            throw error;
          }
        );
        if (!found) {
          throw new Error(`${source} does not have the product`);
        }

        controllers.filter((_, other) => other !== index).forEach((other) => other.abort());
        return found;
      })
    );
  } catch {
    if (failures.length > 0) {
      throw failures.find((error) => error instanceof ProductLookupTimeoutError) ?? failures[0];
    }

    return null;
  } finally {
    signal.removeEventListener('abort', abortAll);
  }
}

/**
 * Looks a barcode up in the sources the setting allows: Open Food Facts and USDA together, then
 * Musclog. Null means they all lack the product. A source that could not be asked makes a miss an
 * error, because the product may be there.
 */
async function findBarcodeProduct(
  barcode: string,
  searchSource: FoodSearchSource,
  signal: AbortSignal
): Promise<ProductDetailsQueryData | null> {
  const allows = (source: ExternalFoodProductSource) =>
    searchSource === 'both' || searchSource === source;
  const stages: ExternalFoodProductSource[][] = [
    (['openfood', 'usda'] as const).filter(allows),
    (['musclog'] as const).filter(allows),
  ];
  let failure: unknown;

  for (const sources of stages) {
    if (signal.aborted) {
      throw Object.assign(new Error('Product lookup cancelled'), { name: 'AbortError' });
    }

    try {
      const found = await firstFoundProduct(sources, barcode, signal);
      if (found) {
        return found;
      }
    } catch (error) {
      if (signal.aborted) {
        throw error;
      }

      if (!failure || error instanceof ProductLookupTimeoutError) {
        failure = error;
      }
    }
  }

  if (failure) {
    throw failure;
  }

  return null;
}

/**
 * Cross-source barcode lookup behind the "try another source" flow. Fetches every provider
 * other than {@link currentSource} in parallel and returns the first result whose core macros
 * are non-zero, or `null` when no other provider yields usable nutrition.
 */
export async function findAlternateBarcodeSource(
  barcode: string,
  currentSource: BarcodeNutritionSource
): Promise<ProductDetailsQueryData | null> {
  const results = await Promise.all(
    (['openfood', 'usda', 'musclog'] as const)
      .filter((source) => source !== currentSource)
      .map((source) => BARCODE_LOOKUPS[source](barcode).catch(() => null))
  );
  const found = results.find((r): r is ProductDetailsQueryData => {
    if (!r) {
      return false;
    }

    const macros = parseCoreMacrosFromAlternateSource(r);
    return macros !== null && !areCoreMacrosEffectivelyZero(macros);
  });

  return found ?? null;
}

/**
 * `data` is the product, or `status: 'failure'` when the sources lack it. A lookup that could not
 * be completed is an error (`isLoadingError`) and is tried again the next time it is asked for.
 */
export function useFoodProductDetails(
  barcode: string | null,
  usdaId: string | number | null = null
) {
  const { foodSearchSource } = useSettings();

  return useQuery({
    queryKey: ['product-details', barcode, usdaId, foodSearchSource],
    queryFn: async ({ signal }): Promise<ProductDetailsQueryData> => {
      if (usdaId) {
        const product = await fetchUSDAProductById(usdaId, signal);
        return product ? { status: 'success', product, source: 'usda' } : { status: 'failure' };
      }

      if (!barcode) {
        return null;
      }

      const found = await findBarcodeProduct(barcode, foodSearchSource, signal);
      return found ?? { status: 'failure', code: barcode };
    },
    enabled: Boolean(barcode || usdaId),
    staleTime: 1000 * 60 * 10,
    // Someone is waiting at the camera: one more try, but never a second 20 second wait.
    retry: (failureCount, error) =>
      failureCount < 1 && !(error instanceof ProductLookupTimeoutError),
    // Every lookup must end in an answer or an error; the default pauses it while a browser is offline.
    networkMode: 'always',
  });
}
