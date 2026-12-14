import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';

import { openCropperAsync } from '@/utils/file';
import { pickImagesFromGallery } from '@/utils/galleryImagePicker';
import { showSnackbar } from '@/utils/snackbarService';

const logPhase = (label: string, startedAt: number) => {
  console.log(`[CameraCaptureFlow] ${label}: ${Date.now() - startedAt}ms`);
};

type UseGalleryCaptureFlowOptions = {
  quality: number;
  process: (fileUri: string) => Promise<void>;
  gallerySelectionLimit?: number;
};

export function useGalleryCaptureFlow({
  quality,
  process,
  gallerySelectionLimit = 1,
}: UseGalleryCaptureFlowOptions) {
  const { t } = useTranslation();

  const crop = useCallback(
    async (imageUri: string): Promise<string | null> => {
      const startedAt = Date.now();
      const cropped = await openCropperAsync({
        imageUri,
        format: 'jpeg',
        compressImageQuality: quality,
      });
      logPhase('crop step', startedAt);

      return cropped?.path ?? null;
    },
    [quality]
  );

  const cropAndProcess = useCallback(
    async (imageUri: string): Promise<void> => {
      const cropped = await crop(imageUri);

      if (!cropped) {
        return;
      }

      await process(cropped);
    },
    [crop, process]
  );

  const pickFromGallery = useCallback(async () => {
    try {
      const pickerStartedAt = Date.now();
      const uris = await pickImagesFromGallery(gallerySelectionLimit);
      logPhase('gallery picker', pickerStartedAt);

      if (uris.length === 0) {
        return;
      }

      const cropped: string[] = [];
      let failed = false;
      for (const uri of uris) {
        try {
          const path = await crop(uri);
          if (path) {
            cropped.push(path);
          }
        } catch (error) {
          console.error('Error cropping gallery image:', error);
          failed = true;
          break;
        }
      }

      try {
        for (const path of cropped) {
          await process(path);
        }
      } catch (error) {
        console.error('Error processing gallery image:', error);
        failed = true;
      }

      if (failed) {
        showSnackbar('error', t('food.aiCamera.cameraError'));
      }
    } catch (error) {
      console.error('Error picking image from gallery:', error);
      showSnackbar('error', t('food.aiCamera.galleryError'));
    }
  }, [crop, gallerySelectionLimit, process, t]);

  return { cropAndProcess, pickFromGallery };
}
