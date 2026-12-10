import { readLabelEnergyKcal } from '../labelEnergy';

describe('readLabelEnergyKcal', () => {
  describe('both units printed, automatic: the kcal figure wins', () => {
    it.each([
      ['391 kJ / 93 kcal', 93],
      ['1046kJ/250kcal', 250],
      ['120 kcal = 504 kJ', 120],
      ['Energie 1539 kJ (368 kcal)', 368],
      ['247 кДж / 59 ккал', 59],
      ['Energy (kJ) 1849 Energy (kcal) 442', 442],
      ['Energy (kJ/kcal) 2218/530', 530],
      ['Energy 2218/530', 530],
      ['180 kJ\n43 kcal\n0 g\n10.6 g\n0 g', 43],
    ])('%j -> %p', (copiedText, expected) => {
      expect(readLabelEnergyKcal(copiedText, '')).toBeCloseTo(expected, 5);
    });
  });

  describe('both units printed, a unit picked', () => {
    it('picks kcal', () => {
      expect(readLabelEnergyKcal('391 kJ / 93 kcal', 'kcal')).toBeCloseTo(93, 5);
    });

    it('picks kj and converts the kJ figure', () => {
      expect(readLabelEnergyKcal('391 kJ / 93 kcal', 'kj')).toBeCloseTo(391 / 4.184, 5);
    });
  });

  describe('one unit printed', () => {
    it.each([
      ['Energie 218 kJ', 218 / 4.184],
      ['Energy 2,370 kJ', 2370 / 4.184],
      ['1 539 kJ', 1539 / 4.184],
      ['220 kcal', 220],
      ['Calories 230', 230],
      ['60 g\nper bar: 215 kcal, protein 20 g', 215],
    ])('%j -> %p', (copiedText, expected) => {
      expect(readLabelEnergyKcal(copiedText, '')).toBeCloseTo(expected, 5);
    });
  });

  describe('the picked unit is not the one on the label: the label wins', () => {
    it('reads kJ from the copy when kcal was picked', () => {
      expect(readLabelEnergyKcal('1500 kJ', 'kcal')).toBeCloseTo(1500 / 4.184, 5);
    });

    it('reads kcal from the copy when kj was picked', () => {
      expect(readLabelEnergyKcal('93 kcal', 'kj')).toBeCloseTo(93, 5);
    });

    it('ignores the unit the model added when the label only names kcal', () => {
      expect(readLabelEnergyKcal('230 kJ', 'kj', 'Nutrition Facts\nCalories 230')).toBeCloseTo(
        230,
        5
      );
    });
  });

  describe('no unit in the copied text', () => {
    it('takes the unit from the label text', () => {
      expect(readLabelEnergyKcal('858', '', 'Energy (kJ) 858\nProtein (g) 10')).toBeCloseTo(
        858 / 4.184,
        5
      );
    });

    it('uses the picked unit when nothing names one', () => {
      expect(readLabelEnergyKcal('230', 'kj')).toBeCloseTo(230 / 4.184, 5);
    });

    it('reads kcal when nothing names a unit and nothing is picked', () => {
      expect(readLabelEnergyKcal('230', '')).toBeCloseTo(230, 5);
    });
  });

  describe('the copied text holds no energy figure', () => {
    it('reads the energy from the label text', () => {
      expect(readLabelEnergyKcal('Per 100g', '', 'Per 100g\nEnergy 391 kJ / 93 kcal')).toBeCloseTo(
        93,
        5
      );
    });

    it('returns 0 when the copy names no figure and there is no label text', () => {
      expect(readLabelEnergyKcal('energyText', '')).toBe(0);
    });

    it('returns 0 for empty input', () => {
      expect(readLabelEnergyKcal('', '')).toBe(0);
    });
  });
});
