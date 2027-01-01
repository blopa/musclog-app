import { detectorSettings, textReaderFiles } from '@/utils/textReaderFiles';

const FILES = [
  'ch_PP-OCRv4_det_infer.onnx',
  'ch_PP-OCRv4_rec_infer.onnx',
  'ch_ppocr_mobile_v2.0_cls_infer.onnx',
  'ppocr_keys_v1.txt',
];

describe('textReaderFiles', () => {
  it('picks the detection, recognition, classifier and dictionary files', () => {
    expect(textReaderFiles(FILES)).toEqual({
      detection: 'ch_PP-OCRv4_det_infer.onnx',
      recognition: 'ch_PP-OCRv4_rec_infer.onnx',
      classifier: 'ch_ppocr_mobile_v2.0_cls_infer.onnx',
      dictionary: 'ppocr_keys_v1.txt',
    });
  });

  it('ignores files it does not need, whatever order the folder lists them in', () => {
    expect(textReaderFiles(['README.md', 'ppocr_keys_v1.txt', ...FILES.slice(0, 3)])).toEqual(
      expect.objectContaining({ dictionary: 'ppocr_keys_v1.txt' })
    );
  });

  it.each([
    ['the detection model', FILES.filter((name) => !name.includes('_det_'))],
    ['the recognition model', FILES.filter((name) => !name.includes('_rec_'))],
    ['the classifier', FILES.filter((name) => !name.includes('_cls_'))],
    ['the dictionary', FILES.filter((name) => !name.endsWith('.txt'))],
  ])('returns null when %s is missing', (_label, names) => {
    expect(textReaderFiles(names)).toBeNull();
  });

  it('returns null for an empty folder', () => {
    expect(textReaderFiles([])).toBeNull();
  });
});

const V6_FILES = [
  'PP-OCRv6_small_det_infer.onnx',
  'eslav_PP-OCRv5_mobile_rec_infer.onnx',
  'eslav_keys.txt',
  'PP-OCRv6_small_rec_infer.onnx',
  'ch_ppocr_mobile_v2.0_cls_infer.onnx',
  'ppocrv6_small_keys.txt',
];

describe('textReaderFiles with a Cyrillic recognizer', () => {
  it.each([undefined, 'en', 'de-DE', 'pt-BR'])('uses the main recognizer for %s', (language) => {
    expect(textReaderFiles(V6_FILES, language)).toMatchObject({
      recognition: 'PP-OCRv6_small_rec_infer.onnx',
      dictionary: 'ppocrv6_small_keys.txt',
    });
  });

  it.each(['ru', 'ru-RU'])('uses the Cyrillic recognizer and its dictionary for %s', (language) => {
    expect(textReaderFiles(V6_FILES, language)).toMatchObject({
      recognition: 'eslav_PP-OCRv5_mobile_rec_infer.onnx',
      dictionary: 'eslav_keys.txt',
    });
  });

  it('falls back to the main recognizer when an older download has no Cyrillic one', () => {
    expect(textReaderFiles(FILES, 'ru')).toMatchObject({
      recognition: 'ch_PP-OCRv4_rec_infer.onnx',
      dictionary: 'ppocr_keys_v1.txt',
    });
  });
});

describe('detectorSettings', () => {
  it('uses the thresholds each detector was published with', () => {
    expect(detectorSettings('PP-OCRv6_small_det_infer.onnx')).toEqual({
      detectionThreshold: 0.2,
      detectionBoxThreshold: 0.45,
      detectionUnclipRatiop: 1.4,
    });
    expect(detectorSettings('ch_PP-OCRv4_det_infer.onnx')).toEqual({
      detectionThreshold: 0.3,
      detectionBoxThreshold: 0.5,
      detectionUnclipRatiop: 1.6,
    });
  });
});
