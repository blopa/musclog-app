import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { useSubModalState, useSubModalVisibility } from '@/hooks/useSubModalVisibility';
import { detectBarcodes } from '@/utils/barcodeScanner';
import { mediumImpactHaptic } from '@/utils/feedbackHaptics';
import { isQrCodeType } from '@/utils/imageCodes';
import { OpticalFrameProbe } from '@/utils/optical/frameProbe';
import { showSnackbar } from '@/utils/snackbarService';

type UseBarcodeScanner = {
  visible: boolean;
  onBarcodeScanned?: (data: string) => void;
  onClose: () => void;
  ignoresForeignQr?: boolean;
  onLookUp?: () => void;
};

type DetectedBarcode = { barcode: string; photoUri?: string };

type MissingProduct = Partial<DetectedBarcode> & { lookupFailed?: boolean };

export function useBarcodeScanner({
  visible,
  onBarcodeScanned,
  onClose,
  ignoresForeignQr = false,
  onLookUp,
}: UseBarcodeScanner) {
  const { t } = useTranslation();
  const [isSearchingBarcode, setIsSearchingBarcode] = useSubModalVisibility(visible);
  const isSearchingBarcodeRef = useRef(false);
  const [detected, setDetected] = useSubModalState<DetectedBarcode | null>(visible, null);
  const [missingProduct, setMissingProduct] = useSubModalState<MissingProduct | null>(
    visible,
    null
  );
  const [cameraResumeKey, setCameraResumeKey] = useState(0);
  const opticalProbeRef = useRef(new OpticalFrameProbe());
  const [isOpticalStreamDetected, setIsOpticalStreamDetected] = useSubModalVisibility(visible);

  useEffect(() => {
    if (visible) {
      return;
    }

    isSearchingBarcodeRef.current = false;
    opticalProbeRef.current.reset();
  }, [visible]);

  const dismissOpticalStreamHint = useCallback(() => {
    opticalProbeRef.current.dismiss();
    setIsOpticalStreamDetected(false);
  }, [setIsOpticalStreamDetected]);

  const offerOpticalReceiver = useCallback(
    () => setIsOpticalStreamDetected(true),
    [setIsOpticalStreamDetected]
  );

  const lookUpBarcode = useCallback(
    (barcode: string, photoUri?: string) => {
      isSearchingBarcodeRef.current = true;
      mediumImpactHaptic();
      onLookUp?.();
      if (onBarcodeScanned) {
        onBarcodeScanned(barcode);
        onClose();
        return;
      }

      setIsSearchingBarcode(true);
      setDetected({ barcode, photoUri });
    },
    [onLookUp, onBarcodeScanned, onClose, setDetected, setIsSearchingBarcode]
  );

  const watchForOpticalStream = useCallback(
    (data: string) => {
      const probed = opticalProbeRef.current.observe(data);
      if (probed === 'detected') {
        setIsOpticalStreamDetected(true);
      }

      return probed !== 'ignored';
    },
    [setIsOpticalStreamDetected]
  );

  const handleLiveBarcodeScanned = useCallback(
    ({ data, type }: { data: string; type?: string }) => {
      if (isSearchingBarcodeRef.current) {
        return;
      }

      if (watchForOpticalStream(data)) {
        return;
      }

      if (ignoresForeignQr && type && isQrCodeType(type)) {
        return;
      }

      lookUpBarcode(data);
    },
    [ignoresForeignQr, lookUpBarcode, watchForOpticalStream]
  );

  const handleBarcodeTextSearchSubmit = useCallback(
    (barcode: string) => {
      if (!barcode) {
        showSnackbar('error', t('food.aiCamera.barcodeTextSearchRequired'));
        return;
      }

      lookUpBarcode(barcode);
    },
    [lookUpBarcode, t]
  );

  const processBarcodeImage = useCallback(
    async (fileUri: string) => {
      if (isSearchingBarcodeRef.current) {
        return;
      }

      isSearchingBarcodeRef.current = true;
      setIsSearchingBarcode(true);
      try {
        const barcode = await detectBarcodes(fileUri);
        if (barcode) {
          lookUpBarcode(barcode, fileUri);
        } else {
          showSnackbar('error', t('food.aiCamera.noBarcodeFound'));
          isSearchingBarcodeRef.current = false;
          setIsSearchingBarcode(false);
          if (!onBarcodeScanned) {
            setMissingProduct({});
          }
        }
      } catch (error) {
        console.error('Error detecting barcode:', error);
        showSnackbar('error', t('food.aiCamera.cameraError'));
        isSearchingBarcodeRef.current = false;
        setIsSearchingBarcode(false);
      }
    },
    [t, onBarcodeScanned, lookUpBarcode, setMissingProduct, setIsSearchingBarcode]
  );

  const handleBarcodeLookupComplete = useCallback(() => {
    setIsSearchingBarcode(false);
  }, [setIsSearchingBarcode]);

  const reportNotFound = useCallback(
    (lookupFailed: boolean) => {
      setMissingProduct({ ...detected, lookupFailed });
      setDetected(null);
      isSearchingBarcodeRef.current = false;
      setIsSearchingBarcode(false);
    },
    [detected, setDetected, setIsSearchingBarcode, setMissingProduct]
  );

  const retryLookUp = useCallback(() => {
    if (!missingProduct?.barcode) {
      return;
    }

    setMissingProduct(null);
    lookUpBarcode(missingProduct.barcode, missingProduct.photoUri);
  }, [missingProduct, lookUpBarcode, setMissingProduct]);

  const handleFoodDetailsClose = useCallback(() => {
    setDetected(null);
    isSearchingBarcodeRef.current = false;
    setIsSearchingBarcode(false);
    setCameraResumeKey((k) => k + 1);
  }, [setDetected, setIsSearchingBarcode]);

  const handleFoodNotFoundClose = useCallback(() => {
    setMissingProduct(null);
    setDetected(null);
    isSearchingBarcodeRef.current = false;
    setIsSearchingBarcode(false);
    setCameraResumeKey((k) => k + 1);
  }, [setDetected, setMissingProduct, setIsSearchingBarcode]);

  return {
    isSearchingBarcode,
    isSearchingBarcodeRef,
    detectedBarcode: detected?.barcode ?? null,
    detectedPhotoUri: detected?.photoUri,
    missingProduct,
    isFoodNotFoundModalVisible: missingProduct !== null,
    reportNotFound,
    retryLookUp,
    isOpticalStreamDetected,
    dismissOpticalStreamHint,
    offerOpticalReceiver,
    lookUpBarcode,
    cameraResumeKey,
    watchForOpticalStream,
    handleLiveBarcodeScanned,
    handleBarcodeTextSearchSubmit,
    processBarcodeImage,
    handleBarcodeLookupComplete,
    handleFoodDetailsClose,
    handleFoodNotFoundClose,
  };
}
