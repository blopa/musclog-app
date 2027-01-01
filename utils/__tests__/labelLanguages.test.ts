import { restoreCyrillicOcr } from '@/utils/cyrillicLookalikes';
import { readLabelFrame } from '@/utils/liveLabel';
import { classifyLabelText } from '@/utils/nutritionLabelText';

import recognized from './fixtures/labelLanguages.json';

const PRINTED = {
  fat: 6.4,
  carbs: 61,
  protein: 12,
  fiber: 6.7,
  saturatedFat: 1.2,
  sugar: 12,
  sodiumMg: 32,
};

describe('a label in each app language or Chinese, read without knowing which', () => {
  it.each(Object.entries(recognized))('%s', (_name, result) => {
    const ocr = restoreCyrillicOcr(result);
    const { checked } = readLabelFrame(ocr, '');

    expect(checked).toMatchObject(PRINTED);
    expect(Math.abs((checked?.kcal ?? 0) - 365)).toBeLessThan(1);
    expect(classifyLabelText(ocr.text)).toBe('label');
  });
});
