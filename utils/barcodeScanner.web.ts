import Quagga, { QuaggaJSCodeReader } from '@ericblade/quagga2';

import { handleError } from '@/utils/handleError';
import { decodeQrFromRgba } from '@/utils/optical/webQrDecode';

import type { ImageCodes } from './photoRouting';

const MAX_QR_SIDE_PX = 1600;

export async function detectBarcodes(imageUri: string) {
  const readers = [
    'upc_reader',
    'upc_e_reader',
    'ean_reader',
    'ean_8_reader',
  ] as QuaggaJSCodeReader[];
  const attempts = [
    { patchSize: 'medium', halfSample: false, size: 800 },
    { patchSize: 'large', halfSample: false, size: 800 },
    { patchSize: 'small', halfSample: false, size: 800 },
    { patchSize: 'medium', halfSample: false, size: 0 },
    { patchSize: 'large', halfSample: false, size: 0 },
  ];

  for (const { patchSize, halfSample, size } of attempts) {
    const result = await Quagga.decodeSingle({
      src: imageUri,
      numOfWorkers: 0,
      locate: true,
      inputStream: { size },
      locator: { patchSize, halfSample },
      decoder: { readers },
    });

    if (result?.codeResult?.code) {
      return result.codeResult.code as string;
    }
  }

  return null;
}

async function loadImage(imageUri: string): Promise<HTMLImageElement> {
  const image = new Image();
  image.src = imageUri;
  await new Promise<void>((resolve, reject) => {
    image.onload = () => resolve();
    image.onerror = (event) => reject(event);
  });

  return image;
}

async function readQrTexts(imageUri: string): Promise<string[]> {
  const image = await loadImage(imageUri);
  const longestSide = Math.max(image.naturalWidth, image.naturalHeight);
  const scale = Math.min(1, MAX_QR_SIDE_PX / longestSide);
  const width = Math.max(1, Math.round(image.naturalWidth * scale));
  const height = Math.max(1, Math.round(image.naturalHeight * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) {
    throw new Error('2D canvas context is unavailable');
  }

  context.drawImage(image, 0, 0, width, height);
  const imageData = context.getImageData(0, 0, width, height);
  const text = await decodeQrFromRgba({ data: imageData.data, width, height });

  return text ? [text] : [];
}

export async function detectImageCodes(imageUri: string): Promise<ImageCodes> {
  let productBarcode: string | null = null;
  try {
    productBarcode = await detectBarcodes(imageUri);
  } catch (error) {
    handleError(error, 'barcodeScanner.web.detectImageCodes', { showSnackbar: false });
  }

  if (productBarcode) {
    return { productBarcode, qrTexts: [] };
  }

  let qrTexts: string[] = [];
  try {
    qrTexts = await readQrTexts(imageUri);
  } catch (error) {
    handleError(error, 'barcodeScanner.web.detectImageCodes', { showSnackbar: false });
  }

  return { productBarcode: null, qrTexts };
}
