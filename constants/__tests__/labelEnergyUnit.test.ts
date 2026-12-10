import { parseLabelEnergyUnitChoice } from '@/constants/settings';

describe('parseLabelEnergyUnitChoice', () => {
  it.each([
    [null, ''],
    [undefined, ''],
    ['', ''],
    ['x', ''],
    ['kj', 'kj'],
    ['kcal', 'kcal'],
  ])('reads %p as %p', (raw, expected) => {
    expect(parseLabelEnergyUnitChoice(raw)).toBe(expected);
  });
});
