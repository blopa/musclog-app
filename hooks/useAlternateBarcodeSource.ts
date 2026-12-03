import { useCallback } from 'react';

import { findAlternateBarcodeSource } from '@/hooks/useFoodProductDetails';
import { useSubModalState, useSubModalVisibility } from '@/hooks/useSubModalVisibility';
import {
  type BarcodeSearchProduct,
  inferBarcodeNutritionSource,
  type ProductDetailsQueryData,
} from '@/utils/externalFoodProduct';
import { handleError } from '@/utils/handleError';

type UseAlternateBarcodeSourceParams = {
  visible: boolean;
  barcode: string | null | undefined;
  productDetails: ProductDetailsQueryData | null | undefined;
  productFromSearch?: BarcodeSearchProduct | null;
  errorContext: string;
  onExhausted?: () => void;
};

export function useAlternateBarcodeSource({
  visible,
  barcode,
  productDetails,
  productFromSearch = null,
  errorContext,
  onExhausted,
}: UseAlternateBarcodeSourceParams) {
  const [refetchedProductDetails, setRefetchedProductDetails] =
    useSubModalState<ProductDetailsQueryData | null>(visible, null);
  const [isRefetchingSource, setIsRefetchingSource] = useSubModalVisibility(visible);
  const [alternateSourceLookupFailed, setAlternateSourceLookupFailed] =
    useSubModalVisibility(visible);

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
      // eslint-disable-next-line @typescript-eslint/no-floating-promises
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
    setAlternateSourceLookupFailed,
    setIsRefetchingSource,
    setRefetchedProductDetails,
  ]);

  return {
    refetchedProductDetails,
    isRefetchingSource,
    alternateSourceLookupFailed,
    tryAnotherSource,
  };
}
