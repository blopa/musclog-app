import { textReaderFiles } from '@/utils/textReaderFiles';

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
