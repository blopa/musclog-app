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
  | ({ kind: 'notFound' } & ReadBarcode)
  | ({ kind: 'lookupFailed' } & ReadBarcode);

export type NotFoundKind = Exclude<MissingProduct['kind'], 'noBarcodeInPhoto'>;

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

  const { isSearchingPhoto, stopSearchingPhoto, release, acceptBarcode, ...reader } =
    useBarcodeReader({
      visible,
      ignoresForeignQr,
      onBarcode: startLookUp,
      onPhotoWithoutBarcode: reportNoBarcodeInPhoto,
    });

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
    (kind: NotFoundKind) => {
      release();
      setLookup((current) =>
        current.kind === 'looking' || current.kind === 'found' ? { ...current, kind } : current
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
    ...reader,
    isSearchingBarcode: isSearchingPhoto || lookup.kind === 'looking',
    detectedBarcode: product?.barcode ?? null,
    missingProduct,
    reportNotFound,
    retryLookUp,
    lookUpBarcode: acceptBarcode,
    cameraResumeKey,
    handleBarcodeLookupComplete,
    closeProduct: resumeCamera,
  };
}
