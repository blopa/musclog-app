import { useCallback, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';

import type { LabelPhotoOptions } from '@/components/camera/useLabelScanSession';
import type { ChangeOrigin, useMealCameraSession } from '@/components/camera/useMealCameraSession';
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
  guessFrom?: ChangeOrigin;
};

type PhotoFlow =
  | { kind: 'idle' }
  | { kind: 'checking' }
  | { kind: 'readingLabel' }
  | { kind: 'mealGuess'; uri: string }
  | ({ kind: 'choosing' } & PhotoChoice);

const IDLE: PhotoFlow = { kind: 'idle' };

const asChoosing = (choice: PhotoChoice): PhotoFlow => ({ kind: 'choosing', ...choice });

const afterChoice = ({ uri, guessFrom }: PhotoChoice): PhotoFlow =>
  guessFrom ? { kind: 'mealGuess', uri } : IDLE;

export type RoutedMeal = Pick<
  ReturnType<typeof useMealCameraSession>,
  'takePhoto' | 'holdsOnlyThisPhoto' | 'suspend' | 'resume' | 'resumeKept' | 'abandon'
>;

type UsePhotoRoutingOptions = PhotoRoutingAbilities & {
  visible: boolean;
  meal: RoutedMeal;
  onBarcode: (barcode: string, photoUri: string) => void;
  onOptical: () => void;
  onLabel: (uri: string, options: LabelPhotoOptions) => Promise<void>;
  onReadingMeal: () => void;
};

export function usePhotoRouting({
  visible,
  canReadLabel,
  canReadMeal,
  meal,
  onBarcode,
  onOptical,
  onLabel,
  onReadingMeal,
}: UsePhotoRoutingOptions) {
  const { i18n } = useTranslation();
  const language = i18n.resolvedLanguage ?? i18n.language;
  const abortRef = useRef<AbortController | null>(null);
  const [flow, setFlow] = useSubModalState<PhotoFlow>(visible, IDLE);
  const choice = flow.kind === 'choosing' ? flow : null;
  const hasMealGuess = flow.kind === 'mealGuess' || choice?.guessFrom !== undefined;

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

  const readMeal = (uri: string, isGuess: boolean) => {
    setFlow(isGuess ? { kind: 'mealGuess', uri } : IDLE);
    onReadingMeal();

    return meal.takePhoto(uri, {
      onFailure: (message) =>
        setFlow(
          asChoosing({
            uri,
            reason: { kind: 'failed', message },
            guessFrom: isGuess ? 'camera' : undefined,
          })
        ),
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
    meal.abandon(choice?.guessFrom);
    setFlow(IDLE);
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

    if (choice.reason.kind === 'change' && meal.resumeKept()) {
      setFlow(afterChoice(choice));
    } else {
      void readMeal(choice.uri, choice.guessFrom !== undefined);
    }
  };

  const openChange = (origin: ChangeOrigin) => {
    if (flow.kind !== 'mealGuess') {
      return;
    }

    meal.suspend(origin);
    setFlow(asChoosing({ uri: flow.uri, reason: { kind: 'change' }, guessFrom: origin }));
  };

  const closeChoice = () => {
    if (!choice) {
      return;
    }

    meal.resume(choice.guessFrom);
    setFlow(afterChoice(choice));
  };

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
    showsMealGuess: hasMealGuess && meal.holdsOnlyThisPhoto,
    openChange,
    readLabelFrom: readLabel,
  };
}
