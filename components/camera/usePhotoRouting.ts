import { useCallback, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';

import type { LabelPhotoOptions } from '@/components/camera/useLabelScanSession';
import type { useMealCameraSession } from '@/components/camera/useMealCameraSession';
import { useSubModalState } from '@/hooks/useSubModalVisibility';
import { recognizeText } from '@/services/OcrService';
import { detectImageCodes } from '@/utils/barcodeScanner';
import { handleError } from '@/utils/handleError';
import { hasDraftInput, hasTypedDetails } from '@/utils/mealPhotoDraft';
import {
  type PhotoChoiceReason,
  type PhotoRoutingAbilities,
  routeFoodPhoto,
} from '@/utils/photoRouting';

export type ChangeOrigin = 'camera' | 'sheet' | 'review';

export type PhotoChoice = {
  uri: string;
  reason: PhotoChoiceReason;
  text?: string;
  returnTo?: ChangeOrigin;
};

type PhotoFlow =
  | { kind: 'idle' }
  | { kind: 'checking' }
  | { kind: 'readingLabel' }
  | { kind: 'mealGuess'; uri: string }
  | ({ kind: 'choosing' } & PhotoChoice);

const IDLE: PhotoFlow = { kind: 'idle' };

const asChoosing = (choice: PhotoChoice): PhotoFlow => ({ kind: 'choosing', ...choice });

const afterChoice = ({ uri, returnTo }: PhotoChoice): PhotoFlow =>
  returnTo ? { kind: 'mealGuess', uri } : IDLE;

export type RoutedMeal = Pick<
  ReturnType<typeof useMealCameraSession>,
  | 'takePhoto'
  | 'draft'
  | 'collectsPhotos'
  | 'hasKeptReview'
  | 'reopenReview'
  | 'dismissReview'
  | 'startOverReview'
  | 'openSheet'
  | 'hideSheet'
  | 'discardDraft'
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
  const hasMealGuess = flow.kind === 'mealGuess' || choice?.returnTo !== undefined;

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
            returnTo: isGuess ? 'camera' : undefined,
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
    if (choice?.returnTo === 'review') {
      meal.startOverReview();
    }

    if (hasDraftInput(meal.draft)) {
      meal.discardDraft();
    } else {
      meal.hideSheet();
    }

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

    if (choice.reason.kind === 'change' && meal.hasKeptReview) {
      meal.reopenReview();
      setFlow(afterChoice(choice));
    } else if (choice.reason.kind === 'change' && meal.draft.photos.length > 0) {
      meal.openSheet();
      setFlow(afterChoice(choice));
    } else {
      void readMeal(choice.uri, choice.returnTo !== undefined);
    }
  };

  const openChange = (returnTo: ChangeOrigin) => {
    if (flow.kind !== 'mealGuess') {
      return;
    }

    if (returnTo === 'sheet') {
      meal.hideSheet();
    } else if (returnTo === 'review') {
      meal.dismissReview();
    }

    setFlow(asChoosing({ uri: flow.uri, reason: { kind: 'change' }, returnTo }));
  };

  const closeChoice = () => {
    if (!choice) {
      return;
    }

    if (choice.returnTo === 'sheet') {
      meal.openSheet();
    } else if (choice.returnTo === 'review') {
      meal.reopenReview();
    }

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
    showsMealGuess:
      hasMealGuess &&
      !hasTypedDetails(meal.draft) &&
      (!meal.collectsPhotos || meal.draft.photos.length === 1),
    openChange,
    readLabelFrom: readLabel,
  };
}
