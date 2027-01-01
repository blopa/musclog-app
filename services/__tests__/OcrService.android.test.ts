import { recognizeText as mlkitRecognizeText } from 'rn-mlkit-ocr';

import { ppOcrModule } from '@/modules/ppocr';
import { localTextReaderStores } from '@/services/localModels/modelStore';
import { recognizeText } from '@/services/OcrService.android';
import { handleError } from '@/utils/handleError';
import { TextReaderDownloadingError } from '@/utils/ocrErrors';

jest.mock('rn-mlkit-ocr', () => ({ recognizeText: jest.fn() }));
jest.mock('@/modules/ppocr', () => ({
  ppOcrModule: { load: jest.fn(), detect: jest.fn(), unload: jest.fn() },
}));
let mockReaderSnapshot = {};
jest.mock('@/services/localModels/modelStore', () => ({
  localTextReaderStores: {
    large: {
      getInstalled: jest.fn(async () => null),
      getSnapshot: () => mockReaderSnapshot,
    },
    small: {
      getInstalled: jest.fn(async () => null),
      getSnapshot: () => mockReaderSnapshot,
    },
  },
}));
jest.mock('expo-file-system/legacy', () => ({
  readDirectoryAsync: jest.fn(async () => [
    'PP-OCRv6_small_det_infer.onnx',
    'PP-OCRv6_small_rec_infer.onnx',
    'ppocrv6_small_keys.txt',
    'eslav_PP-OCRv5_mobile_rec_infer.onnx',
    'eslav_keys.txt',
    'ch_ppocr_mobile_v2.0_cls_infer.onnx',
  ]),
}));
jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));

const mlkit = mlkitRecognizeText as jest.Mock;
const getInstalled = localTextReaderStores.large.getInstalled as jest.Mock;
const engine = ppOcrModule as unknown as { load: jest.Mock; detect: jest.Mock };

const LINE = { text: 'Protein 9 g', score: 0.9, frame: { left: 1, top: 2, width: 3, height: 4 } };
const ML_KIT_RESULT = { text: 'from ML Kit', blocks: [] };

const install = (folder: string) => {
  mockReaderSnapshot = {};
  getInstalled.mockResolvedValue({
    modelPath: `file:///reader/${folder}/PP-OCRv6_small_det_infer.onnx`,
  });
};

beforeEach(() => {
  jest.clearAllMocks();
  mockReaderSnapshot = {};
  getInstalled.mockResolvedValue(null);
  engine.load.mockResolvedValue(undefined);
  engine.detect.mockResolvedValue([LINE]);
  mlkit.mockResolvedValue(ML_KIT_RESULT);
});

describe('Android text recognition', () => {
  it('reads with ML Kit while the larger reader is not downloaded', async () => {
    await expect(recognizeText('file:///label.jpg')).resolves.toMatchObject({
      text: 'from ML Kit',
    });
    expect(engine.load).not.toHaveBeenCalled();
  });

  it('reads with the downloaded reader once it is there', async () => {
    install('one');

    await expect(recognizeText('file:///label.jpg', 'en')).resolves.toMatchObject({
      text: 'Protein 9 g',
      blocks: [{ text: 'Protein 9 g', frame: { x: 1, y: 2, width: 3, height: 4 } }],
    });
    expect(engine.load).toHaveBeenCalledWith({
      detectionThreshold: 0.2,
      detectionBoxThreshold: 0.45,
      detectionUnclipRatiop: 1.4,
      models: {
        detectionModelPath: '/reader/one/PP-OCRv6_small_det_infer.onnx',
        recognitionModelPath: '/reader/one/PP-OCRv6_small_rec_infer.onnx',
        classifierModelPath: '/reader/one/ch_ppocr_mobile_v2.0_cls_infer.onnx',
        dictionaryPath: '/reader/one/ppocrv6_small_keys.txt',
      },
    });
    expect(engine.detect).toHaveBeenCalledWith('/label.jpg');
    expect(mlkit).not.toHaveBeenCalled();
  });

  it('loads once for one language and again for one that needs another recognizer', async () => {
    install('two');

    await recognizeText('file:///a.jpg', 'en');
    await recognizeText('file:///b.jpg', 'de');
    expect(engine.load).toHaveBeenCalledTimes(1);

    await recognizeText('file:///c.jpg', 'ru-RU');
    expect(engine.load).toHaveBeenCalledTimes(2);
    expect(engine.load.mock.calls[1][0].models.dictionaryPath).toBe('/reader/two/eslav_keys.txt');
  });

  it('looks the installed reader up once until its store changes', async () => {
    install('four');

    await recognizeText('file:///a.jpg');
    await recognizeText('file:///b.jpg');
    expect(getInstalled).toHaveBeenCalledTimes(1);

    install('five');
    await recognizeText('file:///c.jpg');
    expect(getInstalled).toHaveBeenCalledTimes(2);
    expect(engine.load.mock.calls.at(-1)[0].models.dictionaryPath).toBe(
      '/reader/five/ppocrv6_small_keys.txt'
    );
  });

  it('falls back to ML Kit when the downloaded reader fails, reporting it once', async () => {
    install('three');
    engine.load.mockRejectedValue(new Error('bad model'));

    await expect(recognizeText('file:///a.jpg')).resolves.toMatchObject({ text: 'from ML Kit' });
    await expect(recognizeText('file:///b.jpg')).resolves.toMatchObject({ text: 'from ML Kit' });
    expect(engine.load).toHaveBeenCalledTimes(2);
    expect(handleError).toHaveBeenCalledTimes(1);
  });

  it('names the failure of a recognizer Play services is still fetching', async () => {
    mlkit.mockRejectedValueOnce(
      new Error(
        'com.google.mlkit.common.MlKitException: Waiting for the text optional module to be downloaded. Please wait.'
      )
    );

    await expect(recognizeText('file:///label.jpg')).rejects.toBeInstanceOf(
      TextReaderDownloadingError
    );
  });
});
