import { recognizeText as mlkitRecognizeText } from 'rn-mlkit-ocr';
import Ocr from '@gutenye/ocr-react-native';

import { recognizeText as recognizeAndroid } from '../../services/OcrService.android';
import { recognizeText as recognizeIos } from '../../services/OcrService.ios';

jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));
jest.mock('rn-mlkit-ocr', () => ({
  getAvailableLanguages: jest.fn(),
  recognizeText: jest.fn(),
}));
jest.mock('@gutenye/ocr-react-native', () => ({
  __esModule: true,
  default: { create: jest.fn() },
}));

beforeEach(() => {
  jest.spyOn(console, 'error').mockImplementation(() => undefined);
});

afterEach(() => {
  jest.restoreAllMocks();
});

it('flags the Android read as failed when ML Kit throws', async () => {
  (mlkitRecognizeText as jest.Mock).mockRejectedValueOnce(new Error('mlkit down'));

  const result = await recognizeAndroid('file:///label.jpg');

  expect(result).toMatchObject({ text: '', blocks: [], failed: true });
});

it('flags the iOS read as failed when the OCR engine throws', async () => {
  const detect = jest.fn().mockRejectedValueOnce(new Error('engine down'));
  (Ocr.create as jest.Mock).mockResolvedValueOnce({ detect });

  const result = await recognizeIos('file:///label.jpg');

  expect(result).toMatchObject({ text: '', blocks: [], failed: true });
});
