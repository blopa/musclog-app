import type { RefObject } from 'react';
import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';

import type { CameraViewRef } from '@/components/CameraView';
import { useGalleryCaptureFlow } from '@/hooks/useGalleryCaptureFlow';
import { showSnackbar } from '@/utils/snackbarService';

export const BARCODE_PHOTO_QUALITY = 0.8;
export const AI_PHOTO_QUALITY = 0.85;

type UseCameraCaptureFlowOptions = {
  cameraRef: RefObject<CameraViewRef | null>;
  quality: number;
  process: (fileUri: string) => Promise<void>;
  gallerySelectionLimit?: number;
};

export function useCameraCaptureFlow({
  cameraRef,
  quality,
  process,
  gallerySelectionLimit = 1,
}: UseCameraCaptureFlowOptions) {
  const { t } = useTranslation();

  const { cropAndProcess, pickFromGallery } = useGalleryCaptureFlow({
    quality,
    process,
    gallerySelectionLimit,
  });

  const takePicture = useCallback(async (): Promise<void> => {
    if (!cameraRef.current) {
      return;
    }

    try {
      const photo = await cameraRef.current.takePictureAsync();
      await cropAndProcess(photo.uri);
    } catch (error) {
      console.error('Error taking picture:', error);
      showSnackbar('error', t('food.aiCamera.cameraError'));
    }
  }, [cameraRef, cropAndProcess, t]);

  return { takePicture, pickFromGallery };
}
