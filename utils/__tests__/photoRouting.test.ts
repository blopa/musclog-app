import type { OcrResult } from '@/services/OcrService';
import type { ImageCodes } from '@/utils/imageCodes';
import { routeFoodPhoto } from '@/utils/photoRouting';
import { base44Encode } from '@/utils/optical/base44';
import { type FrameHeader, packFrame } from '@/utils/optical/frameProtocol';

const header = (overrides: Partial<FrameHeader> = {}): FrameHeader => ({
  blockLen: 8,
  k: 4,
  payloadFnv: 0x1234_5678,
  seq: 0,
  sessionId: 0xabcd,
  totalLen: 32,
  ...overrides,
});

const opticalFrame = base44Encode(packFrame(header(), new Uint8Array(header().blockLen).fill(7)));

const LABEL_TEXT = `Nutrition Facts
Serving size 30 g
Energy 1672 kJ / 400 kcal
Fat 20 g
Carbohydrate 40 g
Sugars 3.5 g
Protein 8.0 g
Salt 0.1 g`;

const NO_CODES: ImageCodes = { productBarcode: null, qrTexts: [] };

type Overrides = {
  codes?: ImageCodes | (() => Promise<ImageCodes>);
  text?: OcrResult | (() => Promise<OcrResult>);
  canReadLabel?: boolean;
  canReadMeal?: boolean;
  canReadText?: boolean;
  signal?: AbortSignal;
  onStageError?: jest.Mock;
};

function run(overrides: Overrides = {}) {
  const readText = jest.fn(
    typeof overrides.text === 'function'
      ? overrides.text
      : async () => overrides.text ?? { text: '' }
  );
  const detectCodes = jest.fn(
    typeof overrides.codes === 'function'
      ? overrides.codes
      : async () => overrides.codes ?? NO_CODES
  );
  const onStageError = overrides.onStageError ?? jest.fn();
  const route = routeFoodPhoto({
    uri: 'file:///photo.jpg',
    signal: overrides.signal ?? new AbortController().signal,
    canReadLabel: overrides.canReadLabel ?? true,
    canReadMeal: overrides.canReadMeal ?? true,
    canReadText: overrides.canReadText ?? true,
    detectCodes,
    readText,
    onStageError,
  });

  return { route, readText, detectCodes, onStageError };
}

const never = <T>(signal: AbortSignal) =>
  new Promise<T>((_resolve, reject) => {
    signal.addEventListener('abort', () => reject(new Error('aborted')), { once: true });
  });

describe('routeFoodPhoto', () => {
  it('routes a product barcode before anything else and never reads text', async () => {
    const { route, readText } = run({
      codes: { productBarcode: '5901234123457', qrTexts: [opticalFrame] },
      text: { text: LABEL_TEXT },
    });

    await expect(route).resolves.toEqual({ kind: 'barcode', barcode: '5901234123457' });
    expect(readText).not.toHaveBeenCalled();
  });

  it('routes a Musclog optical QR frame to optical', async () => {
    const { route, readText } = run({ codes: { productBarcode: null, qrTexts: [opticalFrame] } });

    await expect(route).resolves.toEqual({ kind: 'optical' });
    expect(readText).not.toHaveBeenCalled();
  });

  it('ignores a foreign QR code and carries on to text', async () => {
    const { route, readText } = run({
      codes: { productBarcode: null, qrTexts: ['https://example.com'] },
      text: { text: LABEL_TEXT },
    });

    await expect(route).resolves.toEqual({ kind: 'label', ocr: { text: LABEL_TEXT } });
    expect(readText).toHaveBeenCalledTimes(1);
  });

  it('chooses with noAi when neither reader is available and never reads text', async () => {
    const { route, readText } = run({ canReadLabel: false, canReadMeal: false });

    await expect(route).resolves.toEqual({ kind: 'choose', reason: { kind: 'noAi' } });
    expect(readText).not.toHaveBeenCalled();
  });

  it('routes label text to label with the OCR result', async () => {
    const { route } = run({ text: { text: LABEL_TEXT } });

    await expect(route).resolves.toEqual({ kind: 'label', ocr: { text: LABEL_TEXT } });
  });

  it('does not route label text to label when only the meal reader is available', async () => {
    const { route } = run({ canReadLabel: false, text: { text: LABEL_TEXT } });

    await expect(route).resolves.toEqual({
      kind: 'choose',
      reason: { kind: 'unsure' },
      ocr: { text: LABEL_TEXT },
    });
  });

  it('routes little text to meal', async () => {
    const { route } = run({ text: { text: 'a bowl of pasta' } });

    await expect(route).resolves.toEqual({ kind: 'meal' });
  });

  it('chooses unsure and never reads text when the reader is not installed', async () => {
    const { route, readText } = run({
      canReadText: false,
      text: { text: LABEL_TEXT },
    });

    await expect(route).resolves.toEqual({ kind: 'choose', reason: { kind: 'unsure' } });
    expect(readText).not.toHaveBeenCalled();
  });

  it('chooses unsure without reading text when a label or meal could be read but canReadText is false', async () => {
    const { route, readText } = run({
      canReadText: false,
      canReadLabel: true,
      canReadMeal: true,
      text: { text: 'a bowl of pasta' },
    });

    await expect(route).resolves.toEqual({ kind: 'choose', reason: { kind: 'unsure' } });
    expect(readText).not.toHaveBeenCalled();
  });

  it('chooses unsure for little text when only the label reader is available', async () => {
    const { route } = run({ canReadMeal: false, text: { text: 'a bowl of pasta' } });

    await expect(route).resolves.toEqual({
      kind: 'choose',
      reason: { kind: 'unsure' },
      ocr: { text: 'a bowl of pasta' },
    });
  });

  it('chooses unsure for unsure text and carries the OCR result', async () => {
    const text =
      'Bread Sourdough Rustic Loaf Freshly Baked Every Morning Family Bakery Warm Crust Soft Inside Local Flour Water Salt Yeast Sea Salt';
    const { route } = run({ text: { text } });

    await expect(route).resolves.toEqual({
      kind: 'choose',
      reason: { kind: 'unsure' },
      ocr: { text },
    });
  });

  it('chooses ocrFailed and reports the error when the reader throws', async () => {
    const error = new Error('ocr broke');
    const onStageError = jest.fn();
    const { route } = run({
      text: async () => {
        throw error;
      },
      onStageError,
    });

    await expect(route).resolves.toEqual({ kind: 'choose', reason: { kind: 'ocrFailed' } });
    expect(onStageError).toHaveBeenCalledWith(error, 'text');
  });

  it('reports a code detection failure and keeps routing to text', async () => {
    const error = new Error('no barcode module');
    const onStageError = jest.fn();
    const { route } = run({
      codes: async () => {
        throw error;
      },
      text: { text: LABEL_TEXT },
      onStageError,
    });

    await expect(route).resolves.toEqual({ kind: 'label', ocr: { text: LABEL_TEXT } });
    expect(onStageError).toHaveBeenCalledWith(error, 'codes');
  });

  it('is cancelled when aborted before it starts', async () => {
    const controller = new AbortController();
    controller.abort();
    const { route, detectCodes, readText } = run({
      signal: controller.signal,
      text: { text: LABEL_TEXT },
    });

    await expect(route).resolves.toEqual({ kind: 'cancelled' });
    expect(readText).not.toHaveBeenCalled();
  });

  it('is cancelled while code detection is pending', async () => {
    const controller = new AbortController();
    const { route, readText } = run({
      signal: controller.signal,
      codes: () => never<ImageCodes>(controller.signal),
      text: { text: LABEL_TEXT },
    });

    controller.abort();

    await expect(route).resolves.toEqual({ kind: 'cancelled' });
    expect(readText).not.toHaveBeenCalled();
  });

  it('is cancelled while text reading is pending', async () => {
    const controller = new AbortController();
    const { route } = run({
      signal: controller.signal,
      text: () => never<OcrResult>(controller.signal),
    });

    setTimeout(() => controller.abort(), 0);

    await expect(route).resolves.toEqual({ kind: 'cancelled' });
  });
});
