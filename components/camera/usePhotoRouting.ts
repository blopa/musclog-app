import { useCallback, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';

import type { LabelPhotoOptions } from '@/components/camera/useLabelScanSession';
import { useSubModalState } from '@/hooks/useSubModalVisibility';
import { recognizeText } from '@/services/OcrService';
import { detectImageCodes } from '@/utils/barcodeScanner';
import { handleError } from '@/utils/handleError';
import {
  type PhotoChoiceReason,
  type PhotoRoutingAbilities,
  routeFoodPhoto,
} from '@/utils/photoRouting';

export type PhotoChoice = {
  uri: string;
  reason: PhotoChoiceReason;
  text?: string;
  isMealGuess: boolean;
  fromReview: boolean;
};

type PhotoFlow =
  | { kind: 'idle' }
  | { kind: 'checking' }
  | { kind: 'readingLabel' }
  | { kind: 'mealGuess'; uri: string }
  | ({ kind: 'choosing' } & PhotoChoice);

const IDLE: PhotoFlow = { kind: 'idle' };

const asChoosing = (
  choice: Pick<PhotoChoice, 'uri' | 'reason'> & Partial<PhotoChoice>
): PhotoFlow => ({ kind: 'choosing', isMealGuess: false, fromReview: false, ...choice });

type UsePhotoRoutingOptions = PhotoRoutingAbilities & {
  visible: boolean;
  onBarcode: (barcode: string, photoUri: string) => void;
  onOptical: () => void;
  onLabel: (uri: string, options: LabelPhotoOptions) => Promise<void>;
  onMeal: (uri: string, options: { onFailure: (message: string) => void }) => Promise<void>;
  onLeaveMeal: (choice: PhotoChoice | null) => void;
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
  const [flow, setFlow] = useSubModalState<PhotoFlow>(visible, IDLE);
  const choice = flow.kind === 'choosing' ? flow : null;

  useEffect(() => (visible ? () => abortRef.current?.abort() : undefined), [visible]);

  const cancel = useCallback(() => abortRef.current?.abort(), []);

  const readLabel = async (uri: string, text?: string) => {
    setFlow({ kind: 'readingLabel' });
    try {
      await onLabel(uri, {
        text,
        onFailure: (message) =>
          setFlow(asChoosing({ uri, text, reason: { kind: 'failed', message } })),
      });
    } finally {
      setFlow((current) => (current.kind === 'readingLabel' ? IDLE : current));
    }
  };

  const readMeal = (uri: string, isMealGuess: boolean) => {
    setFlow(isMealGuess ? { kind: 'mealGuess', uri } : IDLE);

    return onMeal(uri, {
      onFailure: (message) =>
        setFlow(asChoosing({ uri, isMealGuess, reason: { kind: 'failed', message } })),
    });
  };

  const route = async (uri: string) => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setFlow({ kind: 'checking' });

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
        setFlow((current) => (current.kind === 'checking' ? IDLE : current));
      }
    }

    if (controller.signal.aborted) {
      return;
    }

    switch (result.kind) {
      case 'barcode':
        onBarcode(result.barcode, uri);
        break;
      case 'optical':
        onOptical();
        break;
      case 'label':
        await readLabel(uri, result.text);
        break;
      case 'meal':
        await readMeal(uri, true);
        break;
      case 'choose':
        setFlow(asChoosing({ uri, reason: result.reason, text: result.text }));
        break;
      case 'cancelled':
        break;
    }
  };

  const leave = () => {
    setFlow(IDLE);
    onLeaveMeal(choice);
  };

  const chooseLabel = () => {
    if (!choice) {
      return;
    }

    leave();
    void readLabel(choice.uri, choice.text);
  };

  const chooseMeal = () => {
    if (choice) {
      void readMeal(choice.uri, choice.isMealGuess);
    }
  };

  const openChange = ({ fromReview = false } = {}) => {
    if (flow.kind === 'mealGuess') {
      setFlow(
        asChoosing({ uri: flow.uri, reason: { kind: 'change' }, isMealGuess: true, fromReview })
      );
    }
  };

  const closeChoice = () =>
    setFlow((current) => {
      if (current.kind !== 'choosing') {
        return current;
      }

      return current.isMealGuess ? { kind: 'mealGuess', uri: current.uri } : IDLE;
    });

  const reset = () => {
    abortRef.current?.abort();
    setFlow(IDLE);
  };

  return {
    route,
    cancel,
    reset,
    isChecking: flow.kind === 'checking',
    isReadingLabel: flow.kind === 'readingLabel',
    choice,
    closeChoice,
    leave,
    chooseLabel,
    chooseMeal,
    hasMealGuess: flow.kind === 'mealGuess' || (choice?.isMealGuess ?? false),
    openChange,
    readLabelFrom: readLabel,
  };
}
