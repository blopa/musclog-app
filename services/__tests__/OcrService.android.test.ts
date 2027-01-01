import { recognizeText as mlkitRecognizeText } from 'rn-mlkit-ocr';

import { recognizeText } from '@/services/OcrService.android';
import { TextReaderDownloadingError } from '@/utils/ocrErrors';

jest.mock('rn-mlkit-ocr', () => ({ recognizeText: jest.fn() }));

describe('Android text recognition', () => {
  it('names the failure of a recognizer Play services is still fetching', async () => {
    (mlkitRecognizeText as jest.Mock).mockRejectedValueOnce(
      new Error(
        'com.google.mlkit.common.MlKitException: Waiting for the text optional module to be downloaded. Please wait.'
      )
    );

    await expect(recognizeText('file:///label.jpg')).rejects.toBeInstanceOf(
      TextReaderDownloadingError
    );
  });
});
