import { useCallback, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';

import { useSubModalVisibility } from '@/hooks/useSubModalVisibility';
import { detectBarcodes } from '@/utils/barcodeScanner';
import { mediumImpactHaptic } from '@/utils/feedbackHaptics';
import { isQrCodeType } from '@/utils/imageCodes';
import { OpticalFrameProbe } from '@/utils/optical/frameProbe';
import { showSnackbar } from '@/utils/snackbarService';

type UseBarcodeReader = {
  visible: boolean;
  onBarcode: (barcode: string, photoUri?: string) => void;
  onPhotoWithoutBarcode?: () => void;
  ignoresForeignQr?: boolean;
};

export function useBarcodeReader({
  visible,
  onBarcode,
  onPhotoWithoutBarcode,
  ignoresForeignQr = false,
}: UseBarcodeReader) {
  const { t } = useTranslation();
  const [isSearchingPhoto, setIsSearchingPhoto] = useSubModalVisibility(visible);
  const claimRef = useRef(false);
  const opticalProbeRef = useRef(new OpticalFrameProbe());
  const [isOpticalStreamDetected, setIsOpticalStreamDetected] = useSubModalVisibility(visible);

  useEffect(() => {
    if (visible) {
      return;
    }

    claimRef.current = false;
    opticalProbeRef.current.reset();
  }, [visible]);

  const isClaimed = useCallback(() => claimRef.current, []);

  const stopSearchingPhoto = useCallback(() => setIsSearchingPhoto(false), [setIsSearchingPhoto]);

  const release = useCallback(() => {
    claimRef.current = false;
    setIsSearchingPhoto(false);
  }, [setIsSearchingPhoto]);

  const dismissOpticalStreamHint = useCallback(() => {
    opticalProbeRef.current.dismiss();
    setIsOpticalStreamDetected(false);
  }, [setIsOpticalStreamDetected]);

  const offerOpticalReceiver = useCallback(
    () => setIsOpticalStreamDetected(true),
    [setIsOpticalStreamDetected]
  );

  const acceptBarcode = useCallback(
    (barcode: string, photoUri?: string) => {
      claimRef.current = true;
      mediumImpactHaptic();
      onBarcode(barcode, photoUri);
    },
    [onBarcode]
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
      if (claimRef.current) {
        return;
      }

      if (watchForOpticalStream(data)) {
        return;
      }

      if (ignoresForeignQr && type && isQrCodeType(type)) {
        return;
      }

      acceptBarcode(data);
    },
    [ignoresForeignQr, acceptBarcode, watchForOpticalStream]
  );

  const handleBarcodeTextSearchSubmit = useCallback(
    (barcode: string) => {
      if (!barcode) {
        showSnackbar('error', t('food.aiCamera.barcodeTextSearchRequired'));
        return;
      }

      acceptBarcode(barcode);
    },
    [acceptBarcode, t]
  );

  const processBarcodeImage = useCallback(
    async (fileUri: string) => {
      if (claimRef.current) {
        return;
      }

      claimRef.current = true;
      setIsSearchingPhoto(true);
      try {
        const barcode = await detectBarcodes(fileUri);
        if (barcode) {
          acceptBarcode(barcode, fileUri);
        } else {
          showSnackbar('error', t('food.aiCamera.noBarcodeFound'));
          release();
          onPhotoWithoutBarcode?.();
        }
      } catch (error) {
        console.error('Error detecting barcode:', error);
        showSnackbar('error', t('food.aiCamera.cameraError'));
        release();
      }
    },
    [t, acceptBarcode, release, onPhotoWithoutBarcode, setIsSearchingPhoto]
  );

  return {
    isSearchingPhoto,
    stopSearchingPhoto,
    isClaimed,
    release,
    acceptBarcode,
    isOpticalStreamDetected,
    dismissOpticalStreamHint,
    offerOpticalReceiver,
    watchForOpticalStream,
    handleLiveBarcodeScanned,
    handleBarcodeTextSearchSubmit,
    processBarcodeImage,
  };
}
