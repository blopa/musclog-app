import { recognizeText as mlkitRecognizeText } from 'rn-mlkit-ocr';
import Ocr from '@gutenye/ocr-react-native';

import { recognizeText as recognizeAndroid } from '../../services/OcrService.android';
import { recognizeText as recognizeIos } from '../../services/OcrService.ios';

jest.mock('rn-mlkit-ocr', () => ({
  getAvailableLanguages: jest.fn(),
  recognizeText: jest.fn(),
}));
jest.mock('@gutenye/ocr-react-native', () => ({
  __esModule: true,
  default: { create: jest.fn() },
}));

it('rejects when ML Kit cannot read the photo on Android', async () => {
  (mlkitRecognizeText as jest.Mock).mockRejectedValueOnce(new Error('mlkit down'));

  await expect(recognizeAndroid('file:///label.jpg')).rejects.toThrow('mlkit down');
});

it('rejects when the OCR engine cannot read the photo on iOS', async () => {
  const detect = jest.fn().mockRejectedValueOnce(new Error('engine down'));
  (Ocr.create as jest.Mock).mockResolvedValueOnce({ detect });

  await expect(recognizeIos('file:///label.jpg')).rejects.toThrow('engine down');
});
