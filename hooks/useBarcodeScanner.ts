import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { useSubModalState, useSubModalVisibility } from '@/hooks/useSubModalVisibility';
import { mediumImpactHaptic } from '@/utils/feedbackHaptics';
import { detectBarcodes } from '@/utils/file';
import { OpticalFrameProbe } from '@/utils/optical/frameProbe';
import { showSnackbar } from '@/utils/snackbarService';

type UseBarcodeScanner = {
  visible: boolean;
  onBarcodeScanned?: (data: string) => void;
  onClose: () => void;
  ignoresForeignQr?: boolean;
  onLookUp?: () => void;
};

const QR_CODE_TYPES = new Set(['qr', 'qr_code']);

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
  const [detectedBarcode, setDetectedBarcode] = useSubModalState<string | null>(visible, null);
  const [isFoodNotFoundModalVisible, setIsFoodNotFoundModalVisible] =
    useSubModalVisibility(visible);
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
    (barcode: string) => {
      isSearchingBarcodeRef.current = true;
      mediumImpactHaptic();
      onLookUp?.();
      if (onBarcodeScanned) {
        onBarcodeScanned(barcode);
        onClose();
        return;
      }

      setIsSearchingBarcode(true);
      setDetectedBarcode(barcode);
    },
    [onLookUp, onBarcodeScanned, onClose, setDetectedBarcode, setIsSearchingBarcode]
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

      if (ignoresForeignQr && type && QR_CODE_TYPES.has(type)) {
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
          if (onBarcodeScanned) {
            onBarcodeScanned(barcode);
            onClose();
            return;
          }

          setDetectedBarcode(barcode);
        } else {
          showSnackbar('error', t('food.aiCamera.noBarcodeFound'));
          isSearchingBarcodeRef.current = false;
          setIsSearchingBarcode(false);
          if (!onBarcodeScanned) {
            setIsFoodNotFoundModalVisible(true);
          }
        }
      } catch (error) {
        console.error('Error detecting barcode:', error);
        showSnackbar('error', t('food.aiCamera.cameraError'));
        isSearchingBarcodeRef.current = false;
        setIsSearchingBarcode(false);
      }
    },
    [
      t,
      onBarcodeScanned,
      onClose,
      setDetectedBarcode,
      setIsFoodNotFoundModalVisible,
      setIsSearchingBarcode,
    ]
  );

  const handleBarcodeLookupComplete = useCallback(() => {
    setIsSearchingBarcode(false);
  }, [setIsSearchingBarcode]);

  const handleFoodDetailsClose = useCallback(() => {
    setDetectedBarcode(null);
    isSearchingBarcodeRef.current = false;
    setIsSearchingBarcode(false);
    setCameraResumeKey((k) => k + 1);
  }, [setDetectedBarcode, setIsSearchingBarcode]);

  const handleFoodNotFoundClose = useCallback(() => {
    setIsFoodNotFoundModalVisible(false);
    setDetectedBarcode(null);
    isSearchingBarcodeRef.current = false;
    setIsSearchingBarcode(false);
    setCameraResumeKey((k) => k + 1);
  }, [setDetectedBarcode, setIsFoodNotFoundModalVisible, setIsSearchingBarcode]);

  return {
    isSearchingBarcode,
    isSearchingBarcodeRef,
    detectedBarcode,
    isFoodNotFoundModalVisible,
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
