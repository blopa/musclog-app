import type { PrintedEnergy } from '@/utils/labelEnergy';
import { columnWeights } from '@/utils/labelWeight';

const kcal = (value: number): PrintedEnergy => ({ kcal: value, unit: 'kcal' });

describe('columnWeights', () => {
  it('gives each column the weight of its own per-portion column', () => {
    const weight = columnWeights('per 100 g / per 30 g', [kcal(400), kcal(120)]);

    expect(weight(400)).toBe(100);
    expect(weight(120)).toBe(30);
  });

  it('uses 100 g for a per-100 g label even when a net weight is printed', () => {
    const weight = columnWeights('per 100 g\nnet 250 g', [kcal(400)]);

    expect(weight(400)).toBe(100);
  });

  it('uses the serving weight printed after a serving word', () => {
    const weight = columnWeights('Serving size 2/3 cup (55g)', [kcal(400)]);

    expect(weight(400)).toBe(55);
    expect(weight(120)).toBe(55);
  });

  it('falls back to 100 g when the label has no serving weight', () => {
    expect(columnWeights('Fat 2 g', [kcal(400)])(400)).toBe(100);
  });

  it('reads a decimal comma in the serving weight', () => {
    const weight = columnWeights('por 100 g por porción 12,5 g', [kcal(400), kcal(50)]);

    expect(weight(50)).toBe(12.5);
  });
});
