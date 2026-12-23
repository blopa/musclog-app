import {
  amountChoicesFor,
  densityFromGramsPerUnit,
  densityInUse,
  densityNeedsSaving,
  gramsPerUnit,
  mealGramsQuickSizes,
  sanitizeVolumeEntry,
  switchToVolume,
  VOLUME_STEP,
  VOLUME_UNIT_LABEL_KEYS,
  volumeEntry,
} from '@/utils/foodAmountEntry';
import { VOLUME_UNIT_IDS } from '@/utils/foodVolume';

describe('amount choices', () => {
  it('offers mass and the account volume units for a per-100 g food', () => {
    expect(amountChoicesFor('per_100g', 'metric')).toEqual([
      'mass',
      'ml',
      'l',
      'tsp',
      'tbsp',
      'cup',
    ]);
    expect(amountChoicesFor('per_100g', 'imperial')).toEqual([
      'mass',
      'ml',
      'tsp',
      'tbsp',
      'cup',
      'fl_oz',
    ]);
  });

  it('offers no unit chips for a per-serving food', () => {
    expect(amountChoicesFor('per_serving', 'metric')).toEqual([]);
  });

  it('has a label and a step for every volume unit', () => {
    for (const unit of VOLUME_UNIT_IDS) {
      expect(VOLUME_UNIT_LABEL_KEYS[unit]).toBe(`food.volume.units.${unit}`);
      expect(VOLUME_STEP[unit]).toBeGreaterThan(0);
    }
  });
});

describe('density in use', () => {
  it('prefers a confirmed draft, then the food, then water', () => {
    expect(densityInUse(0.92, 0.5)).toBe(0.5);
    expect(densityInUse(0.92, undefined)).toBe(0.92);
    expect(densityInUse(null, undefined)).toBe(1);
    expect(densityInUse(undefined, 9)).toBe(1);
  });

  it('asks to save only a density the food does not have', () => {
    expect(densityNeedsSaving(0.92, 0.92)).toBe(false);
    expect(densityNeedsSaving(0.92, 0.5)).toBe(true);
    expect(densityNeedsSaving(null, 1)).toBe(true);
  });

  it('converts between a density and the weight of one measure', () => {
    expect(gramsPerUnit(0.92, 'tbsp', 'metric')).toBeCloseTo(13.8, 5);
    expect(densityFromGramsPerUnit(13.8, 'tbsp', 'metric')).toBeCloseTo(0.92, 5);
    expect(densityFromGramsPerUnit(0, 'tbsp', 'metric')).toBeUndefined();
    expect(densityFromGramsPerUnit(5000, 'tsp', 'metric')).toBeUndefined();
  });
});

describe('volume entries', () => {
  it('stores grams as the amount and keeps what was typed', () => {
    expect(
      volumeEntry({
        amount: 800,
        unit: 'ml',
        system: 'metric',
        gramsPerMl: 1.05,
        saveDensity: false,
      })
    ).toEqual({ amount: 840, enteredUnit: 'ml', enteredAmount: 800 });
  });

  it('carries the density only when it has to be saved', () => {
    expect(
      volumeEntry({
        amount: 1,
        unit: 'tbsp',
        system: 'metric',
        gramsPerMl: 0.92,
        saveDensity: true,
      })
    ).toEqual({ amount: 13.8, enteredUnit: 'tbsp', enteredAmount: 1, gramsPerMl: 0.92 });
  });

  it('uses the imperial table for the same unit name', () => {
    const metric = volumeEntry({
      amount: 1,
      unit: 'cup',
      system: 'metric',
      gramsPerMl: 1,
      saveDensity: false,
    });
    const imperial = volumeEntry({
      amount: 1,
      unit: 'cup',
      system: 'imperial',
      gramsPerMl: 1,
      saveDensity: false,
    });

    expect(metric.amount).toBe(250);
    expect(imperial.amount).toBe(236.59);
  });

  it('treats an empty or invalid amount as zero grams', () => {
    expect(
      volumeEntry({
        amount: Number.NaN,
        unit: 'ml',
        system: 'metric',
        gramsPerMl: 1,
        saveDensity: false,
      })
    ).toEqual({ amount: 0, enteredUnit: 'ml', enteredAmount: 0 });
  });

  it('switches from grams to a volume with the amount rounded', () => {
    expect(
      switchToVolume({
        grams: 250,
        unit: 'ml',
        system: 'metric',
        gramsPerMl: 1.03,
        saveDensity: false,
      })
    ).toEqual({ amount: 250, enteredUnit: 'ml', enteredAmount: 242.72 });
  });

  it('starts at a usual amount when there is no weight to convert', () => {
    const result = switchToVolume({
      grams: undefined,
      unit: 'tbsp',
      system: 'metric',
      gramsPerMl: 1,
      saveDensity: false,
    });

    expect(result.enteredAmount).toBe(1);
    expect(result.amount).toBe(15);
  });

  it('falls back to a usual amount when the weight is too small to show', () => {
    const result = switchToVolume({
      grams: 0,
      unit: 'tbsp',
      system: 'metric',
      gramsPerMl: 1,
      saveDensity: false,
    });

    expect(result.enteredAmount).toBe(1);
    expect(result.amount).toBe(15);
  });
});

describe('sanitizing an entry', () => {
  it('keeps a valid unit with a positive amount', () => {
    expect(sanitizeVolumeEntry({ enteredUnit: 'cup', enteredAmount: 2 })).toEqual({
      enteredUnit: 'cup',
      enteredAmount: 2,
    });
  });

  it('drops an unknown unit, a missing amount and an implausible density', () => {
    expect(sanitizeVolumeEntry({ enteredUnit: 'pint' as never, enteredAmount: 2 })).toBeUndefined();
    expect(sanitizeVolumeEntry({ enteredUnit: 'cup', enteredAmount: 0 })).toBeUndefined();
    expect(sanitizeVolumeEntry({ gramsPerMl: 50 })).toBeUndefined();
    expect(sanitizeVolumeEntry(null)).toBeUndefined();
  });

  it('keeps a plausible density', () => {
    expect(sanitizeVolumeEntry({ gramsPerMl: 0.9 })).toEqual({ gramsPerMl: 0.9 });
  });
});

describe('mealGramsQuickSizes', () => {
  it('returns ½× to 2× chips rounded to whole grams for positive totals', () => {
    expect(mealGramsQuickSizes(250)).toEqual([
      { label: '½×', value: 125 },
      { label: '1×', value: 250 },
      { label: '1½×', value: 375 },
      { label: '2×', value: 500 },
    ]);
    expect(mealGramsQuickSizes(101)).toEqual([
      { label: '½×', value: 51 },
      { label: '1×', value: 101 },
      { label: '1½×', value: 152 },
      { label: '2×', value: 202 },
    ]);
  });

  it('returns an empty list when total grams is not positive', () => {
    expect(mealGramsQuickSizes(0)).toEqual([]);
    expect(mealGramsQuickSizes(-10)).toEqual([]);
  });
});
