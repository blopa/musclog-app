import { useCallback, useState } from 'react';

import { useBarcodeReader } from '@/hooks/useBarcodeReader';
import { useSubModalState } from '@/hooks/useSubModalVisibility';

type UseBarcodeLookup = {
  visible: boolean;
  ignoresForeignQr?: boolean;
  onLookUp?: () => void;
};

type ReadBarcode = { barcode: string; photoUri?: string };

export type MissingProduct =
  | { kind: 'noBarcodeInPhoto'; barcode?: undefined; photoUri?: undefined }
  | ({ kind: 'notFound' | 'lookupFailed' } & ReadBarcode);

type Lookup = { kind: 'idle' } | ({ kind: 'looking' | 'found' } & ReadBarcode) | MissingProduct;

const IDLE: Lookup = { kind: 'idle' };

export function useBarcodeLookup({ visible, ignoresForeignQr, onLookUp }: UseBarcodeLookup) {
  const [lookup, setLookup] = useSubModalState<Lookup>(visible, IDLE);
  const [cameraResumeKey, setCameraResumeKey] = useState(0);

  const startLookUp = useCallback(
    (barcode: string, photoUri?: string) => {
      onLookUp?.();
      setLookup({ kind: 'looking', barcode, photoUri });
    },
    [onLookUp, setLookup]
  );

  const reportNoBarcodeInPhoto = useCallback(
    () => setLookup({ kind: 'noBarcodeInPhoto' }),
    [setLookup]
  );

  const reader = useBarcodeReader({
    visible,
    ignoresForeignQr,
    onBarcode: startLookUp,
    onPhotoWithoutBarcode: reportNoBarcodeInPhoto,
  });
  const { acceptBarcode, release, stopSearchingPhoto } = reader;

  const product = lookup.kind === 'looking' || lookup.kind === 'found' ? lookup : null;
  const missingProduct =
    lookup.kind === 'noBarcodeInPhoto' ||
    lookup.kind === 'notFound' ||
    lookup.kind === 'lookupFailed'
      ? lookup
      : null;

  const handleBarcodeLookupComplete = useCallback(() => {
    stopSearchingPhoto();
    setLookup((current) => (current.kind === 'looking' ? { ...current, kind: 'found' } : current));
  }, [stopSearchingPhoto, setLookup]);

  const reportNotFound = useCallback(
    (lookupFailed: boolean) => {
      release();
      setLookup((current) =>
        current.kind === 'looking' || current.kind === 'found'
          ? { ...current, kind: lookupFailed ? 'lookupFailed' : 'notFound' }
          : current
      );
    },
    [release, setLookup]
  );

  const retryLookUp = useCallback(() => {
    if (missingProduct?.barcode) {
      acceptBarcode(missingProduct.barcode, missingProduct.photoUri);
    }
  }, [missingProduct, acceptBarcode]);

  const resumeCamera = useCallback(() => {
    release();
    setLookup(IDLE);
    setCameraResumeKey((key) => key + 1);
  }, [release, setLookup]);

  return {
    isSearchingBarcode: reader.isSearchingPhoto || lookup.kind === 'looking',
    isClaimed: reader.isClaimed,
    detectedBarcode: product?.barcode ?? null,
    missingProduct,
    reportNotFound,
    retryLookUp,
    isOpticalStreamDetected: reader.isOpticalStreamDetected,
    dismissOpticalStreamHint: reader.dismissOpticalStreamHint,
    offerOpticalReceiver: reader.offerOpticalReceiver,
    lookUpBarcode: acceptBarcode,
    cameraResumeKey,
    watchForOpticalStream: reader.watchForOpticalStream,
    handleLiveBarcodeScanned: reader.handleLiveBarcodeScanned,
    handleBarcodeTextSearchSubmit: reader.handleBarcodeTextSearchSubmit,
    processBarcodeImage: reader.processBarcodeImage,
    handleBarcodeLookupComplete,
    closeProduct: resumeCamera,
  };
}
