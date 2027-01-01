import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';

import type { CameraAiProcessing } from '@/components/camera/useCameraAiProcessing';
import { SETTINGS } from '@/constants/settingDefinitions';
import type { LabelEnergyUnitChoice } from '@/constants/settings';
import { SettingsService } from '@/database/services/SettingsService';
import { useSettings } from '@/hooks/useSettings';
import { useSubModalState } from '@/hooks/useSubModalVisibility';
import { recognizeLabelText } from '@/services/labelOcr';
import type { OcrResult } from '@/services/OcrService';
import type { AiLabelProduct } from '@/utils/aiLabelProduct';
import { extractMacrosFromLabelPhoto, extractMacrosFromLabelText } from '@/utils/coachFeatures';
import { readFileAsStringAsync } from '@/utils/file';
import { toFileUri } from '@/utils/fileUri';
import { handleError } from '@/utils/handleError';
import { inBackground } from '@/utils/inBackground';
import { hasLabelMacro, readLabelFrame } from '@/utils/liveLabel';
import type { LabelCapture } from '@/utils/liveLabelSession';
import { TextReaderDownloadingError } from '@/utils/ocrErrors';
import { showSnackbar } from '@/utils/snackbarService';

export type LabelPhotoOptions = {
  ocr?: OcrResult;
  onFailure?: (message: string) => void;
};

export function useLabelScanSession({
  visible,
  ai,
  isAiEnabled,
  canReadText,
  prefersText,
  onProduct,
  onReading,
}: {
  visible: boolean;
  ai: CameraAiProcessing;
  isAiEnabled: boolean;
  canReadText: boolean;
  prefersText: boolean;
  onProduct: (product: AiLabelProduct) => void;
  onReading: (capture: LabelCapture) => void;
}) {
  const { t, i18n } = useTranslation();
  const { labelEnergyUnit } = useSettings();
  const [note, setNote] = useSubModalState(visible, '');
  const ocrLanguage = i18n.resolvedLanguage ?? i18n.language;
  const { run } = ai;
  const setEnergyUnit = useCallback((unit: LabelEnergyUnitChoice) => {
    inBackground(
      SettingsService.set(SETTINGS.labelEnergyUnit, unit),
      'useLabelScanSession.setEnergyUnit'
    );
  }, []);

  const readWithAi = useCallback(
    (uri: string, { ocr, onFailure }: LabelPhotoOptions = {}) =>
      run({
        timerName: 'SmartCamera.aiPhoto',
        logLabel: 'Error processing AI photo',
        onError: onFailure ?? ((message) => showSnackbar('error', message)),
        task: async ({ signal, config }) => {
          const failed = t('food.aiCamera.aiAnalysisFailed');
          const hint = { energyUnit: labelEnergyUnit, note };
          let product: AiLabelProduct | null;

          if (canReadText && (prefersText || config.provider === 'on-device')) {
            const { text, blocks } = ocr ?? (await recognizeLabelText(uri, ocrLanguage));
            if (signal.aborted) {
              return null;
            }

            if (!text.trim()) {
              return failed;
            }

            product = await extractMacrosFromLabelText(config, text, { ...hint, blocks });
          } else {
            const base64 = await readFileAsStringAsync(uri, { encoding: 'base64' });
            if (signal.aborted) {
              return null;
            }

            product = await extractMacrosFromLabelPhoto(config, base64, hint);
          }

          if (signal.aborted) {
            return null;
          }

          if (!product) {
            return failed;
          }

          onProduct(product);

          return null;
        },
      }),
    [run, t, labelEnergyUnit, note, canReadText, prefersText, ocrLanguage, onProduct]
  );

  const readWithoutAi = async (uri: string, { ocr, onFailure }: LabelPhotoOptions = {}) => {
    const nothingRead = (messageKey = 'food.aiCamera.liveLabel.nothingRead') => {
      const message = t(messageKey);

      return onFailure ? onFailure(message) : showSnackbar('error', message);
    };

    try {
      const frame = readLabelFrame(
        ocr ?? (await recognizeLabelText(uri, ocrLanguage)),
        labelEnergyUnit
      );
      if (hasLabelMacro(frame)) {
        onReading({ ...frame, photo: { uri: toFileUri(uri), isPreview: false } });
      } else {
        nothingRead();
      }
    } catch (error) {
      if (error instanceof TextReaderDownloadingError) {
        nothingRead('food.aiCamera.liveLabel.preparing');

        return;
      }

      handleError(error, 'useLabelScanSession.readWithoutAi', { showSnackbar: false });
      nothingRead();
    }
  };

  return {
    takePhoto: isAiEnabled ? readWithAi : readWithoutAi,
    note,
    setNote,
    energy: { unit: labelEnergyUnit, onChange: setEnergyUnit },
  };
}
