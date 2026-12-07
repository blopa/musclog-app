import {
  MAX_GRAMS_PER_ML,
  MIN_GRAMS_PER_ML,
  ML_PER_UNIT,
  VOLUME_UNIT_IDS,
  VOLUME_UNITS,
  defaultVolumeAmount,
  densityFromMeasure,
  gramsToVolume,
  isPlausibleGramsPerMl,
  parseVolumeUnit,
  volumeToGrams,
  volumeToMl,
} from '@/utils/foodVolume';

describe('volume conversions', () => {
  it('converts tablespoons in both systems', () => {
    expect(volumeToMl(1, 'tbsp', 'metric')).toBe(15);
    expect(volumeToMl(1, 'tbsp', 'imperial')).toBeCloseTo(14.7868, 4);
  });

  it('converts a cup of a 0.91 g/ml oil to grams', () => {
    expect(volumeToGrams(1, 'cup', 'metric', 0.91)).toBeCloseTo(227.5, 5);
  });

  it('round trips grams through volume and back', () => {
    const grams = volumeToGrams(2, 'cup', 'imperial', 0.6);
    expect(gramsToVolume(grams, 'cup', 'imperial', 0.6)).toBeCloseTo(2, 6);
  });

  it('returns zero for non-finite or negative amounts', () => {
    expect(volumeToMl(Number.NaN, 'ml', 'metric')).toBe(0);
    expect(volumeToMl(Number.POSITIVE_INFINITY, 'ml', 'metric')).toBe(0);
    expect(volumeToMl(-1, 'cup', 'metric')).toBe(0);
    expect(volumeToGrams(1, 'cup', 'metric', Number.NaN)).toBe(0);
    expect(volumeToGrams(1, 'cup', 'metric', -1)).toBe(0);
  });

  it('returns zero from gramsToVolume when density is not positive', () => {
    expect(gramsToVolume(100, 'ml', 'metric', 0)).toBe(0);
    expect(gramsToVolume(100, 'ml', 'metric', Number.NaN)).toBe(0);
    expect(gramsToVolume(Number.NaN, 'ml', 'metric', 1)).toBe(0);
  });
});

describe('densityFromMeasure', () => {
  it('derives grams per ml from a measured tablespoon', () => {
    expect(densityFromMeasure(14, 1, 'tbsp', 'metric')).toBeCloseTo(0.9333, 4);
  });

  it('rejects zero, negative and NaN inputs', () => {
    expect(densityFromMeasure(0, 1, 'tbsp', 'metric')).toBeUndefined();
    expect(densityFromMeasure(14, 0, 'tbsp', 'metric')).toBeUndefined();
    expect(densityFromMeasure(-14, 1, 'tbsp', 'metric')).toBeUndefined();
    expect(densityFromMeasure(Number.NaN, 1, 'tbsp', 'metric')).toBeUndefined();
    expect(densityFromMeasure(14, Number.NaN, 'tbsp', 'metric')).toBeUndefined();
  });

  it('rejects densities outside the plausible range', () => {
    expect(densityFromMeasure(0.01, 1, 'l', 'metric')).toBeUndefined();
    expect(densityFromMeasure(5000, 1, 'ml', 'metric')).toBeUndefined();
  });
});

describe('plausibility bounds', () => {
  it('accepts values inside the closed range only', () => {
    expect(isPlausibleGramsPerMl(MIN_GRAMS_PER_ML)).toBe(true);
    expect(isPlausibleGramsPerMl(MAX_GRAMS_PER_ML)).toBe(true);
    expect(isPlausibleGramsPerMl(MIN_GRAMS_PER_ML - 0.001)).toBe(false);
    expect(isPlausibleGramsPerMl(MAX_GRAMS_PER_ML + 0.001)).toBe(false);
    expect(isPlausibleGramsPerMl(Number.NaN)).toBe(false);
    expect(isPlausibleGramsPerMl('1')).toBe(false);
  });
});

describe('unit parsing', () => {
  it('parses exact unit ids only', () => {
    expect(parseVolumeUnit('fl_oz')).toBe('fl_oz');
    expect(parseVolumeUnit('FL_OZ')).toBeUndefined();
    expect(parseVolumeUnit('oz')).toBeUndefined();
    expect(parseVolumeUnit('')).toBeUndefined();
    expect(parseVolumeUnit(null)).toBeUndefined();
    expect(parseVolumeUnit(undefined)).toBeUndefined();
  });
});

describe('unit tables', () => {
  it('lists the chips per system', () => {
    expect(VOLUME_UNITS.metric).toEqual(['ml', 'l', 'tsp', 'tbsp', 'cup']);
    expect(VOLUME_UNITS.imperial).toEqual(['ml', 'tsp', 'tbsp', 'cup', 'fl_oz']);
  });

  it('defines every listed unit in ML_PER_UNIT for its system', () => {
    for (const system of ['metric', 'imperial'] as const) {
      for (const unit of VOLUME_UNITS[system]) {
        expect(ML_PER_UNIT[system][unit]).toBeGreaterThan(0);
      }
    }
  });

  it('defines fl_oz in both systems so a stored unit always converts', () => {
    expect(ML_PER_UNIT.metric.fl_oz).toBeGreaterThan(0);
    expect(ML_PER_UNIT.imperial.fl_oz).toBeGreaterThan(0);
  });

  it('gives every unit id a default amount', () => {
    for (const unit of VOLUME_UNIT_IDS) {
      expect(defaultVolumeAmount(unit)).toBeGreaterThan(0);
    }
    expect(defaultVolumeAmount('fl_oz')).toBe(8);
  });
});
