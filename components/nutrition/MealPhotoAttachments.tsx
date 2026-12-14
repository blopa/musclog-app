import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { MealPhotoStrip } from '@/components/camera/MealPhotoStrip';
import { type CameraViewRef, useHasCamera } from '@/components/CameraView';
import { MealPhotoCaptureModal } from '@/components/modals/MealPhotoCaptureModal';
import { AI_PHOTO_QUALITY, useCameraCaptureFlow } from '@/hooks/useCameraCaptureFlow';
import { useMealPhotoLimit } from '@/hooks/useMealPhotoLimit';
import { useSettings } from '@/hooks/useSettings';
import { useTheme } from '@/hooks/useTheme';
import { inBackground } from '@/utils/inBackground';

type MealPhotoAttachmentsProps = {
  photos: readonly string[];
  onAdd: (uri: string, limit: number) => void;
  onRemove: (index: number) => void;
};

export function MealPhotoAttachments({ photos, onAdd, onRemove }: MealPhotoAttachmentsProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const { aiProvider } = useSettings();
  const limit = useMealPhotoLimit(true, aiProvider);
  const hasCamera = useHasCamera();
  const [isCapturing, setIsCapturing] = useState(false);
  const noCameraRef = useRef<CameraViewRef>(null);

  const remaining = Math.max(1, limit - photos.length);
  const addPhoto = (uri: string) => onAdd(uri, limit);

  const { pickFromGallery } = useCameraCaptureFlow({
    cameraRef: noCameraRef,
    quality: AI_PHOTO_QUALITY,
    gallerySelectionLimit: remaining,
    process: async (uri) => addPhoto(uri),
  });

  const handleAdd = () => {
    if (hasCamera) {
      setIsCapturing(true);

      return;
    }

    inBackground(pickFromGallery(), 'MealPhotoAttachments.pickFromGallery');
  };

  return (
    <View style={{ gap: theme.spacing.gap.sm }}>
      <Text className="text-sm font-semibold text-text-secondary">
        {t('food.mealPhotos.addPhoto')}
      </Text>
      <MealPhotoStrip photos={photos} limit={limit} onAdd={handleAdd} onRemove={onRemove} />
      {isCapturing ? (
        <MealPhotoCaptureModal
          onClose={() => setIsCapturing(false)}
          onPhoto={addPhoto}
          gallerySelectionLimit={remaining}
        />
      ) : null}
    </View>
  );
}
