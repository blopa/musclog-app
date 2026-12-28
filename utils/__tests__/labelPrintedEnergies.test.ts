import { printedEnergies } from '@/utils/labelEnergy';

describe('printedEnergies', () => {
  it('reads a kJ and kcal pair on one line as one energy each', () => {
    const energies = printedEnergies('Energy 1526 kJ / 361 kcal');

    expect(energies).toHaveLength(2);
    expect(energies[0].unit).toBe('kj');
    expect(energies[0].kcal).toBeCloseTo(364.7, 1);
    expect(energies[1]).toEqual({ kcal: 361, unit: 'kcal' });
  });

  it('takes units from the row name when the figures carry none', () => {
    const energies = printedEnergies('Energía (kJ/kcal) 251/60 301/72');

    expect(energies.map(({ unit }) => unit)).toEqual(['kj', 'kcal', 'kj', 'kcal']);
    expect(energies[1].kcal).toBe(60);
    expect(energies[3].kcal).toBe(72);
    expect(energies[0].kcal).toBeCloseTo(60, 0);
  });

  it('reads the kcal figure first when the row names kcal before kJ', () => {
    const energies = printedEnergies('Enerji (kcal/kJ) 628/2629');

    expect(energies.map(({ unit }) => unit)).toEqual(['kcal', 'kj']);
    expect(energies[0].kcal).toBe(628);
    expect(energies[1].kcal).toBeCloseTo(628, 0);
  });

  it('gives a unitless second column the unit of its row', () => {
    expect(printedEnergies('kcal 539 80')).toEqual([
      { kcal: 539, unit: 'kcal' },
      { kcal: 80, unit: 'kcal' },
    ]);
  });

  it('ignores the daily reference intake', () => {
    expect(printedEnergies('Reference intake (8400 kJ / 2000 kcal)')).toEqual([]);
    expect(printedEnergies('Reference intake (8 400 kJ/2 000 kcal)')).toEqual([]);
  });

  it('gives nothing for a line that names no energy', () => {
    expect(printedEnergies('Fat 12 g')).toEqual([]);
  });
});
