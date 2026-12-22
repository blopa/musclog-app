import type { GymSnapshot } from '../gym';
import { defaultBarWeightKg, defaultPlates } from '../gym';
import {
  displayedLoadKg,
  isExactLoad,
  nearestLoadableKg,
  platesPerSide,
  roundToLoadable,
} from '../plateCalculator';
import { displayToKg, kgToDisplay } from '../unitConversion';

const commercial = { barWeightKg: 20, plates: defaultPlates('metric') };

const sumOfSide = (load: ReturnType<typeof platesPerSide>) =>
  load.platesPerSide.reduce((sum, plate) => sum + plate.weightKg * plate.count, 0);
const plateCount = (load: ReturnType<typeof platesPerSide>) =>
  load.platesPerSide.reduce((sum, plate) => sum + plate.count, 0);

describe('platesPerSide in pounds', () => {
  const imperialGym = (plates: { lb: number; count: number }[]) => ({
    barWeightKg: displayToKg(45, 'imperial'),
    plates: plates.map(({ lb, count }) => ({ weightKg: displayToKg(lb, 'imperial'), count })),
  });

  it('loads 95 lb with one 25 lb plate per side when that is all the gym has', () => {
    const load = platesPerSide(displayToKg(95, 'imperial'), imperialGym([{ lb: 25, count: 2 }]));
    expect(load.platesPerSide).toHaveLength(1);
    expect(load.platesPerSide[0].count).toBe(1);
    expect(isExactLoad(load)).toBe(true);
  });

  it('prefers one 25 lb plate over six small ones in the default imperial gym', () => {
    const load = platesPerSide(displayToKg(95, 'imperial'), {
      barWeightKg: defaultBarWeightKg('imperial'),
      plates: defaultPlates('imperial'),
    });
    expect(plateCount(load)).toBe(1);
  });

  it('does not call a bar-weight target lighter than the bar', () => {
    const load = platesPerSide(displayToKg(45, 'imperial'), imperialGym([{ lb: 25, count: 2 }]));
    expect(load.belowBar).toBe(false);
    expect(load.platesPerSide).toEqual([]);
    expect(isExactLoad(load)).toBe(true);
  });
});

describe('platesPerSide', () => {
  it('loads an exact weight with the fewest plates', () => {
    const load = platesPerSide(100, commercial);
    expect(sumOfSide(load)).toBeCloseTo(40);
    expect(plateCount(load)).toBe(2);
    expect(load.loadedKg).toBe(100);
    expect(load.remainderKg).toBe(0);
    expect(load.belowBar).toBe(false);
  });

  it('puts one plate on each side for a single-plate load', () => {
    expect(platesPerSide(60, commercial).platesPerSide).toEqual([{ weightKg: 20, count: 1 }]);
  });

  it('loads the empty bar with no plates', () => {
    expect(platesPerSide(20, commercial)).toMatchObject({
      platesPerSide: [],
      loadedKg: 20,
      remainderKg: 0,
      belowBar: false,
    });
  });

  it('says so when the target is lighter than the bar', () => {
    expect(platesPerSide(15, commercial)).toEqual({
      platesPerSide: [],
      loadedKg: 20,
      remainderKg: -5,
      belowBar: true,
    });
  });

  it('reports how far short a target falls when the smallest plate is too big', () => {
    expect(platesPerSide(21, commercial)).toMatchObject({
      platesPerSide: [],
      loadedKg: 20,
      remainderKg: 1,
    });
  });

  it('uses the smallest plate for fractional loads', () => {
    expect(platesPerSide(22.5, commercial)).toMatchObject({
      platesPerSide: [{ weightKg: 1.25, count: 1 }],
      loadedKg: 22.5,
      remainderKg: 0,
    });
  });

  it('finds the exact load when a greedy choice would miss it', () => {
    const limited = {
      barWeightKg: 20,
      plates: [
        { weightKg: 20, count: 2 },
        { weightKg: 15, count: 2 },
        { weightKg: 10, count: 2 },
      ],
    };
    expect(platesPerSide(70, limited)).toEqual({
      platesPerSide: [
        { weightKg: 15, count: 1 },
        { weightKg: 10, count: 1 },
      ],
      loadedKg: 70,
      remainderKg: 0,
      belowBar: false,
    });
  });

  it('never uses more plates than the gym owns, and plates only load in pairs', () => {
    const load = platesPerSide(120, {
      barWeightKg: 20,
      plates: [
        { weightKg: 20, count: 2 },
        { weightKg: 15, count: 2 },
        { weightKg: 10, count: 2 },
      ],
    });
    expect(load.loadedKg).toBe(110);
    expect(load.remainderKg).toBe(10);

    expect(
      platesPerSide(100, { barWeightKg: 20, plates: [{ weightKg: 20, count: 3 }] })
    ).toMatchObject({
      platesPerSide: [{ weightKg: 20, count: 1 }],
      loadedKg: 60,
      remainderKg: 40,
    });
  });

  it('handles a gym with no plates at all', () => {
    expect(platesPerSide(80, { barWeightKg: 20, plates: [] })).toMatchObject({
      platesPerSide: [],
      loadedKg: 20,
    });
  });

  it('loads 135 lb with the 45 lb bar and a pair of 45s', () => {
    const gym = { barWeightKg: defaultBarWeightKg('imperial'), plates: defaultPlates('imperial') };
    const load = platesPerSide(displayToKg(225, 'imperial'), gym);

    expect(load.platesPerSide).toHaveLength(1);
    expect(load.platesPerSide[0].count).toBe(2);
    expect(kgToDisplay(load.loadedKg, 'imperial')).toBeCloseTo(225, 0);
  });

  it('is safe on a non-finite target', () => {
    expect(platesPerSide(Number.NaN, commercial).belowBar).toBe(true);
  });
});

describe('nearestLoadableKg', () => {
  it('snaps to the closest load, rounding a tie down', () => {
    expect(nearestLoadableKg(101, commercial)).toBe(100);
    expect(nearestLoadableKg(101.5, commercial)).toBe(102.5);
    expect(nearestLoadableKg(100, commercial)).toBe(100);
  });

  it('never goes below the bar', () => {
    expect(nearestLoadableKg(5, commercial)).toBe(20);
  });

  it('can go above the target when that is closer', () => {
    expect(nearestLoadableKg(22, commercial)).toBe(22.5);
  });
});

describe('roundToLoadable', () => {
  const gym: GymSnapshot = {
    id: 'g',
    name: 'Home',
    barWeightKg: 20,
    plates: defaultPlates('metric'),
    weightIncrementKg: 2.5,
    equipment: ['barbell', 'dumbbell'],
  };

  it('without a gym, moves a bar in plate pairs and tidies anything else to the input precision', () => {
    expect(roundToLoadable(82.6, 'barbell', null, 'metric')).toBe(82.5);
    expect(roundToLoadable(81.2, 'barbell', null, 'metric')).toBe(80);
    expect(roundToLoadable(12.2, 'dumbbell', undefined, 'metric')).toBe(12);
    expect(roundToLoadable(12.3, 'dumbbell', undefined, 'metric')).toBe(12.5);
  });

  it('snaps a barbell to what the plates can make', () => {
    expect(roundToLoadable(101.5, 'barbell', gym, 'metric')).toBe(102.5);
    expect(roundToLoadable(101.5, 'smith_machine', gym, 'metric')).toBe(102.5);
  });

  it('snaps everything else to the gym increment', () => {
    expect(roundToLoadable(13.7, 'dumbbell', gym, 'metric')).toBe(12.5);
    expect(roundToLoadable(14, 'dumbbell', gym, 'metric')).toBe(15);
    expect(roundToLoadable(17.4, 'cable', { ...gym, weightIncrementKg: 5 }, 'metric')).toBe(15);
  });

  it('falls back to the increment for a barbell in a gym with no plates', () => {
    expect(roundToLoadable(82, 'barbell', { ...gym, plates: [] }, 'metric')).toBe(82.5);
  });

  it('returns 0 for nothing to load', () => {
    expect(roundToLoadable(0, 'barbell', gym, 'metric')).toBe(0);
    expect(roundToLoadable(-3, 'dumbbell', gym, 'metric')).toBe(0);
    expect(roundToLoadable(Number.NaN, 'dumbbell', gym, 'metric')).toBe(0);
  });
});

describe('displayedLoadKg', () => {
  const imperialBarKg = displayToKg(45, 'imperial');
  const squatTargetKg = displayToKg(95, 'imperial');
  const roundedPlateGym = {
    barWeightKg: imperialBarKg,
    plates: [{ weightKg: 11.3262, count: 2 }],
  };

  it('reports the requested weight when the plates match it after unit conversion', () => {
    const load = platesPerSide(squatTargetKg, roundedPlateGym);
    expect(load.loadedKg).not.toBe(squatTargetKg);
    expect(isExactLoad(load)).toBe(true);
    expect(kgToDisplay(displayedLoadKg(load, squatTargetKg), 'imperial')).toBeCloseTo(95, 6);
  });

  it('keeps the loaded weight when the plates miss the target', () => {
    const load = platesPerSide(displayToKg(100, 'imperial'), roundedPlateGym);
    expect(isExactLoad(load)).toBe(false);
    expect(displayedLoadKg(load, displayToKg(100, 'imperial'))).toBe(load.loadedKg);
  });
});
