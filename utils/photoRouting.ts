import type { OcrResult } from '@/services/OcrService';
import type { ImageCodes } from '@/utils/imageCodes';
import { classifyLabelText } from '@/utils/nutritionLabelText';
import { readOpticalStreamIdentity } from '@/utils/optical/frameProbe';

export type PhotoChoiceReason =
  | { kind: 'unsure' }
  | { kind: 'noAi' }
  | { kind: 'ocrFailed' }
  | { kind: 'change' }
  | { kind: 'failed'; message: string };

export type PhotoRoute =
  | { kind: 'barcode'; barcode: string }
  | { kind: 'optical' }
  | { kind: 'label'; ocr: OcrResult }
  | { kind: 'meal' }
  | { kind: 'choose'; reason: PhotoChoiceReason; ocr?: OcrResult }
  | { kind: 'cancelled' };

export type PhotoRoutingAbilities = {
  canReadLabel: boolean;
  canReadMeal: boolean;
  canReadText: boolean;
};

export type PhotoRoutingInput = PhotoRoutingAbilities & {
  uri: string;
  signal: AbortSignal;
  detectCodes: (uri: string) => Promise<ImageCodes>;
  readText: (uri: string) => Promise<OcrResult>;
  onStageError: (error: unknown, stage: 'codes' | 'text') => void;
};

const ABORTED = Symbol('aborted');

function untilAborted<T>(work: Promise<T>, signal: AbortSignal): Promise<T | typeof ABORTED> {
  if (signal.aborted) {
    void work.catch(() => undefined);

    return Promise.resolve(ABORTED);
  }

  return new Promise((resolve, reject) => {
    const abort = () => resolve(ABORTED);
    signal.addEventListener('abort', abort, { once: true });
    work.then(resolve, reject).finally(() => signal.removeEventListener('abort', abort));
  });
}

export async function routeFoodPhoto({
  uri,
  signal,
  canReadLabel,
  canReadMeal,
  canReadText,
  detectCodes,
  readText,
  onStageError,
}: PhotoRoutingInput): Promise<PhotoRoute> {
  try {
    const codes = await untilAborted(detectCodes(uri), signal);
    if (codes === ABORTED) {
      return { kind: 'cancelled' };
    }

    if (codes.productBarcode) {
      return { kind: 'barcode', barcode: codes.productBarcode };
    }

    if (codes.qrTexts.some((text) => readOpticalStreamIdentity(text) !== null)) {
      return { kind: 'optical' };
    }
  } catch (error) {
    onStageError(error, 'codes');
  }

  if (signal.aborted) {
    return { kind: 'cancelled' };
  }

  if (!canReadLabel && !canReadMeal) {
    return { kind: 'choose', reason: { kind: 'noAi' } };
  }

  if (!canReadText) {
    return { kind: 'choose', reason: { kind: 'unsure' } };
  }

  let ocr: OcrResult;
  try {
    const read = await untilAborted(readText(uri), signal);
    if (read === ABORTED) {
      return { kind: 'cancelled' };
    }

    ocr = read;
  } catch (error) {
    onStageError(error, 'text');

    return signal.aborted
      ? { kind: 'cancelled' }
      : { kind: 'choose', reason: { kind: 'ocrFailed' } };
  }

  const verdict = classifyLabelText(ocr.text);
  if (verdict === 'label' && canReadLabel) {
    return { kind: 'label', ocr };
  }

  if (verdict === 'notLabel' && canReadMeal) {
    return { kind: 'meal' };
  }

  return { kind: 'choose', reason: { kind: 'unsure' }, ocr };
}
