import { useCallback, useState } from 'react';

import { findAlternateBarcodeSource } from '@/hooks/useFoodProductDetails';
import {
  type BarcodeSearchProduct,
  inferBarcodeNutritionSource,
  type ProductDetailsQueryData,
} from '@/utils/externalFoodProduct';
import { handleError } from '@/utils/handleError';

type UseAlternateBarcodeSourceParams = {
  barcode: string | null | undefined;
  productDetails: ProductDetailsQueryData | null | undefined;
  productFromSearch?: BarcodeSearchProduct | null;
  errorContext: string;
  onExhausted?: () => void;
};

export function useAlternateBarcodeSource({
  barcode,
  productDetails,
  productFromSearch = null,
  errorContext,
  onExhausted,
}: UseAlternateBarcodeSourceParams) {
  const [refetchedProductDetails, setRefetchedProductDetails] =
    useState<ProductDetailsQueryData | null>(null);
  const [isRefetchingSource, setIsRefetchingSource] = useState(false);
  const [alternateSourceLookupFailed, setAlternateSourceLookupFailed] = useState(false);

  const tryAnotherSource = useCallback(async () => {
    if (!barcode) {
      return;
    }

    setIsRefetchingSource(true);
    const effectiveDetails = refetchedProductDetails ?? productDetails;
    const currentSource = inferBarcodeNutritionSource(effectiveDetails, productFromSearch);

    try {
      const found = await findAlternateBarcodeSource(barcode, currentSource);
      if (found) {
        setAlternateSourceLookupFailed(false);
        setRefetchedProductDetails(found);
      } else {
        setAlternateSourceLookupFailed(true);
        onExhausted?.();
      }
    } catch (error) {
      handleError(error, errorContext);
      setAlternateSourceLookupFailed(true);
      onExhausted?.();
    } finally {
      setIsRefetchingSource(false);
    }
  }, [
    barcode,
    productDetails,
    productFromSearch,
    refetchedProductDetails,
    errorContext,
    onExhausted,
  ]);

  const reset = useCallback(() => {
    setRefetchedProductDetails(null);
    setIsRefetchingSource(false);
    setAlternateSourceLookupFailed(false);
  }, []);

  return {
    refetchedProductDetails,
    isRefetchingSource,
    alternateSourceLookupFailed,
    tryAnotherSource,
    reset,
  };
}
