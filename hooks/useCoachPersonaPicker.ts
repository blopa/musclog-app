import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';

import type { CoachPersonaId, CustomCoachPersona } from '@/constants/coachPersonas';
import { SETTINGS } from '@/constants/settingDefinitions';
import { useCoachPersona } from '@/context/CoachPersonaContext';
import { SettingsService } from '@/database/services/SettingsService';
import { useSettings } from '@/hooks/useSettings';
import { applyPersonaWelcome } from '@/services/coachPersonaWelcome';
import { dataUriFromBase64 } from '@/utils/coachPersonaAvatar';
import { createThumbnail } from '@/utils/file';
import { pickAndCropImageFromGallery } from '@/utils/galleryImagePicker';
import { handleError } from '@/utils/handleError';

const AVATAR_SIZE_PX = 256;

export function useCoachPersonaPicker() {
  const { t } = useTranslation();
  const { aiProvider } = useSettings();
  const persona = useCoachPersona();

  const writeAndGreet = useCallback(
    async (context: string, write: () => Promise<unknown>): Promise<boolean> => {
      try {
        await write();
        await applyPersonaWelcome(aiProvider);

        return true;
      } catch (error) {
        // eslint-disable-next-line @typescript-eslint/no-floating-promises
        handleError(error, `useCoachPersonaPicker.${context}`, {
          snackbarMessage: t('errors.somethingWentWrong'),
        });

        return false;
      }
    },
    [aiProvider, t]
  );

  const selectPersona = useCallback(
    (id: CoachPersonaId) =>
      writeAndGreet('selectPersona', () => SettingsService.set(SETTINGS.coachPersona, id)),
    [writeAndGreet]
  );

  const saveCustomPersona = useCallback(
    (patch: Partial<CustomCoachPersona>) =>
      writeAndGreet('saveCustomPersona', async () => {
        await SettingsService.updateCoachCustomPersona(patch);
        await SettingsService.set(SETTINGS.coachPersona, 'custom');
      }),
    [writeAndGreet]
  );

  const pickAvatar = useCallback(async (): Promise<string | null> => {
    try {
      const croppedPath = await pickAndCropImageFromGallery();
      if (!croppedPath) {
        return null;
      }

      const thumbnail = await createThumbnail(croppedPath, AVATAR_SIZE_PX);

      return thumbnail.base64 ? dataUriFromBase64(thumbnail.base64) : null;
    } catch (error) {
      // eslint-disable-next-line @typescript-eslint/no-floating-promises
      handleError(error, 'useCoachPersonaPicker.pickAvatar', {
        snackbarMessage: t('coach.personaPicker.custom.errorImage'),
      });

      return null;
    }
  }, [t]);

  return { persona, selectPersona, saveCustomPersona, pickAvatar };
}
