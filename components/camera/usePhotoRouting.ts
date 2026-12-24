import { useCallback, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';

import type { LabelPhotoOptions } from '@/components/camera/useLabelScanSession';
import { useSubModalState, useSubModalVisibility } from '@/hooks/useSubModalVisibility';
import { recognizeText } from '@/services/OcrService';
import { detectImageCodes } from '@/utils/barcodeScanner';
import { handleError } from '@/utils/handleError';
import {
  type PhotoChoiceReason,
  type PhotoRoutingAbilities,
  routeFoodPhoto,
} from '@/utils/photoRouting';

export type PhotoChoice = { uri: string; reason: PhotoChoiceReason; text?: string };

type UsePhotoRoutingOptions = PhotoRoutingAbilities & {
  visible: boolean;
  onBarcode: (barcode: string) => void;
  onOptical: () => void;
  onLabel: (uri: string, options: LabelPhotoOptions) => Promise<void>;
  onMeal: (uri: string, options: { onFailure: (message: string) => void }) => Promise<void>;
  onLeaveMeal: () => void;
};

export function usePhotoRouting({
  visible,
  canReadLabel,
  canReadMeal,
  onBarcode,
  onOptical,
  onLabel,
  onMeal,
  onLeaveMeal,
}: UsePhotoRoutingOptions) {
  const { i18n } = useTranslation();
  const language = i18n.resolvedLanguage ?? i18n.language;
  const abortRef = useRef<AbortController | null>(null);
  const barcodePhotoRef = useRef<{ barcode: string; uri: string } | null>(null);
  const [isChecking, setIsChecking] = useSubModalVisibility(visible);
  const [isReadingLabel, setIsReadingLabel] = useSubModalVisibility(visible);
  const [choice, setChoice] = useSubModalState<PhotoChoice | null>(visible, null);
  const [mealPhoto, setMealPhoto] = useSubModalState<string | null>(visible, null);

  useEffect(() => (visible ? () => abortRef.current?.abort() : undefined), [visible]);

  const cancel = useCallback(() => abortRef.current?.abort(), []);

  const readLabel = async (uri: string, text?: string) => {
    setIsReadingLabel(true);
    try {
      await onLabel(uri, {
        text,
        onFailure: (message) => setChoice({ uri, text, reason: { kind: 'failed', message } }),
      });
    } finally {
      setIsReadingLabel(false);
    }
  };

  const readMeal = (uri: string) =>
    onMeal(uri, {
      onFailure: (message) => setChoice({ uri, reason: { kind: 'failed', message } }),
    });

  const route = async (uri: string) => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    barcodePhotoRef.current = null;
    setChoice(null);
    setMealPhoto(null);
    setIsChecking(true);

    let result;
    try {
      result = await routeFoodPhoto({
        uri,
        signal: controller.signal,
        canReadLabel,
        canReadMeal,
        detectCodes: detectImageCodes,
        readText: (photo) => recognizeText(photo, language),
        onStageError: (error, stage) =>
          handleError(error, `usePhotoRouting.${stage}`, { showSnackbar: false }),
      });
    } finally {
      if (abortRef.current === controller) {
        abortRef.current = null;
        setIsChecking(false);
      }
    }

    if (controller.signal.aborted) {
      return;
    }

    switch (result.kind) {
      case 'barcode':
        barcodePhotoRef.current = { barcode: result.barcode, uri };
        onBarcode(result.barcode);
        break;
      case 'optical':
        onOptical();
        break;
      case 'label':
        await readLabel(uri, result.text);
        break;
      case 'meal':
        setMealPhoto(uri);
        await readMeal(uri);
        break;
      case 'choose':
        setChoice({ uri, reason: result.reason, text: result.text });
        break;
      case 'cancelled':
        break;
    }
  };

  const leave = () => {
    setChoice(null);
    setMealPhoto(null);
    onLeaveMeal();
  };

  const chooseLabel = () => {
    if (!choice) {
      return;
    }

    leave();
    void readLabel(choice.uri, choice.text);
  };

  const chooseMeal = () => {
    if (!choice) {
      return;
    }

    setChoice(null);
    void readMeal(choice.uri);
  };

  const openChange = () => {
    if (mealPhoto) {
      setChoice({ uri: mealPhoto, reason: { kind: 'change' } });
    }
  };

  const closeChoice = () => setChoice(null);

  const barcodePhotoFor = (barcode: string | null) =>
    barcode !== null && barcodePhotoRef.current?.barcode === barcode
      ? barcodePhotoRef.current.uri
      : null;

  const reset = () => {
    abortRef.current?.abort();
    setChoice(null);
    setMealPhoto(null);
  };

  return {
    route,
    cancel,
    reset,
    isChecking,
    isReadingLabel,
    choice,
    closeChoice,
    leave,
    chooseLabel,
    chooseMeal,
    hasMealGuess: mealPhoto !== null,
    openChange,
    readLabelFrom: readLabel,
    barcodePhotoFor,
  };
}
