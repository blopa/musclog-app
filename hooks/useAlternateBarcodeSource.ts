import { useCallback } from 'react';

import { findAlternateBarcodeSource } from '@/hooks/useFoodProductDetails';
import { useSettings } from '@/hooks/useSettings';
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
  const { foodSearchSource } = useSettings();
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
      const found = await findAlternateBarcodeSource(barcode, currentSource, foodSearchSource);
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
    foodSearchSource,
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
