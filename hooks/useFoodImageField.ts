import { useTranslation } from 'react-i18next';

import { deleteFoodImage, saveFoodImage } from '@/utils/file';
import { pickAndCropImageFromGallery } from '@/utils/galleryImagePicker';
import { handleError } from '@/utils/handleError';

type FoodImageFieldOptions = {
  imageUrl: string;
  setImageUrl: (uri: string) => void;
  originalImage?: string;
};

export function useFoodImageField({
  imageUrl,
  setImageUrl,
  originalImage = '',
}: FoodImageFieldOptions) {
  const { t } = useTranslation();
  const sessionImage = imageUrl && imageUrl !== originalImage ? imageUrl : undefined;

  const pick = async () => {
    try {
      const croppedPath = await pickAndCropImageFromGallery();
      if (!croppedPath) {
        return;
      }

      setImageUrl(await saveFoodImage(croppedPath, sessionImage));
    } catch (error) {
      handleError(error, 'useFoodImageField.pick', {
        snackbarMessage: t('food.newCustomFood.errorSaving'),
      });
    }
  };

  const remove = async () => {
    if (sessionImage) {
      await deleteFoodImage(sessionImage);
    }

    setImageUrl('');
  };

  return { sessionImage, pick, remove };
}
