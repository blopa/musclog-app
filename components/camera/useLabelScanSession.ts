import { useCallback, useRef } from 'react';
import { useTranslation } from 'react-i18next';

import type { CameraAiProcessing } from '@/components/camera/useCameraAiProcessing';
import { SETTINGS } from '@/constants/settingDefinitions';
import type { LabelEnergyUnitChoice } from '@/constants/settings';
import { SettingsService } from '@/database/services/SettingsService';
import { useSettings } from '@/hooks/useSettings';
import { useSubModalState } from '@/hooks/useSubModalVisibility';
import { recognizeText } from '@/services/OcrService';
import type { AiLabelProduct } from '@/utils/aiLabelProduct';
import { extractMacrosFromLabelPhoto, extractMacrosFromLabelText } from '@/utils/coachFeatures';
import { readFileAsStringAsync } from '@/utils/file';
import { inBackground } from '@/utils/inBackground';
import { showSnackbar } from '@/utils/snackbarService';

export type LabelPhotoOptions = {
  text?: string;
  onFailure?: (message: string) => void;
};

export function useLabelScanSession({
  visible,
  ai,
  prefersText,
  onProduct,
}: {
  visible: boolean;
  ai: CameraAiProcessing;
  prefersText: boolean;
  onProduct: (product: AiLabelProduct) => void;
}) {
  const { t, i18n } = useTranslation();
  const { labelEnergyUnit } = useSettings();
  const [note, setNote] = useSubModalState(visible, '');
  const ocrLanguage = i18n.resolvedLanguage ?? i18n.language;
  const { run } = ai;
  const expectedBarcodeRef = useRef<string | null>(null);

  const expectBarcode = useCallback((barcode: string | null) => {
    expectedBarcodeRef.current = barcode;
  }, []);
  const getExpectedBarcode = useCallback(() => expectedBarcodeRef.current ?? undefined, []);

  const setEnergyUnit = useCallback((unit: LabelEnergyUnitChoice) => {
    inBackground(
      SettingsService.set(SETTINGS.labelEnergyUnit, unit),
      'useLabelScanSession.setEnergyUnit'
    );
  }, []);

  const takePhoto = useCallback(
    (uri: string, { text: readText, onFailure }: LabelPhotoOptions = {}) =>
      run({
        timerName: 'SmartCamera.aiPhoto',
        logLabel: 'Error processing AI photo',
        onError: onFailure ?? ((message) => showSnackbar('error', message)),
        task: async ({ signal, config }) => {
          const failed = t('food.aiCamera.aiAnalysisFailed');
          const hint = { energyUnit: labelEnergyUnit, note };
          let product: AiLabelProduct | null;

          if (prefersText || config.provider === 'on-device') {
            const text = readText ?? (await recognizeText(uri, ocrLanguage)).text;
            if (signal.aborted) {
              return null;
            }

            if (!text.trim()) {
              return failed;
            }

            product = await extractMacrosFromLabelText(config, text, hint);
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

          const barcode = expectedBarcodeRef.current;
          expectedBarcodeRef.current = null;
          onProduct(barcode ? { ...product, code: barcode } : product);

          return null;
        },
      }),
    [run, t, labelEnergyUnit, note, prefersText, ocrLanguage, onProduct]
  );

  return {
    takePhoto,
    expectBarcode,
    getExpectedBarcode,
    note,
    setNote,
    energy: { unit: labelEnergyUnit, onChange: setEnergyUnit },
  };
}
