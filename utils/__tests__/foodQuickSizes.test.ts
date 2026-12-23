import { mealGramsQuickSizes, type QuickSize } from '@/utils/foodAmountEntry';
import { type QuickSizeInput, selectQuickSizes } from '@/utils/foodQuickSizes';

const size = (value: number, label = `${value} g`): QuickSize => ({ label, value });

const base: QuickSizeInput = {
  isServing: false,
  shouldLoadPortions: true,
  databaseQuickSizes: [],
  productServingQuickSize: null,
  productMeasureQuickSizes: [],
  commonPortionQuickSizes: [],
};

describe('selectQuickSizes', () => {
  it('returns nothing for a per-serving basis', () => {
    expect(
      selectQuickSizes({
        ...base,
        isServing: true,
        quickSizes: [size(40)],
        commonPortionQuickSizes: [size(100)],
      })
    ).toEqual([]);
  });

  it('returns explicit quick sizes unchanged, ahead of every other source', () => {
    const explicit = [size(42, 'explicit')];

    expect(
      selectQuickSizes({
        ...base,
        quickSizes: explicit,
        referenceMealGrams: 500,
        databaseQuickSizes: [size(30)],
      })
    ).toBe(explicit);
  });

  it('uses the meal multiplier sizes for a reference meal', () => {
    expect(
      selectQuickSizes({
        ...base,
        referenceMealGrams: 400,
        databaseQuickSizes: [size(30)],
      })
    ).toEqual(mealGramsQuickSizes(400));
  });

  it('returns nothing when portions are not loaded', () => {
    expect(
      selectQuickSizes({
        ...base,
        shouldLoadPortions: false,
        databaseQuickSizes: [size(30)],
        commonPortionQuickSizes: [size(100)],
      })
    ).toEqual([]);
  });

  it('keeps database portions first and adds the common sizes when there is no API portion', () => {
    const result = selectQuickSizes({
      ...base,
      databaseQuickSizes: [size(30)],
      commonPortionQuickSizes: [size(25), size(50), size(100), size(200)],
    });

    expect(result.map((item) => item.value)).toEqual([30, 25, 50, 100, 200]);
  });

  it('does not repeat a common size already shown by the database', () => {
    const result = selectQuickSizes({
      ...base,
      databaseQuickSizes: [size(100)],
      commonPortionQuickSizes: [size(25), size(100)],
    });

    expect(result.map((item) => item.value)).toEqual([100, 25]);
  });

  it('adds up to two far-enough common sizes, nearest first, when one API portion exists', () => {
    const result = selectQuickSizes({
      ...base,
      productServingQuickSize: size(120),
      commonPortionQuickSizes: [size(25), size(50), size(100), size(200)],
    });

    expect(result.map((item) => item.value)).toEqual([120, 50, 200]);
  });

  it('adds up to two common sizes when two API portions exist', () => {
    const result = selectQuickSizes({
      ...base,
      productServingQuickSize: size(120),
      productMeasureQuickSizes: [size(60)],
      commonPortionQuickSizes: [size(25), size(50), size(100), size(200)],
    });

    expect(result.map((item) => item.value)).toEqual([120, 60, 25, 200]);
  });

  it('adds the 100 g entry when three API portions exist and none is 100 g', () => {
    const result = selectQuickSizes({
      ...base,
      productServingQuickSize: size(120),
      productMeasureQuickSizes: [size(60), size(30)],
      commonPortionQuickSizes: [size(25), size(50), size(100), size(200)],
    });

    expect(result.map((item) => item.value)).toEqual([120, 60, 30, 100]);
  });

  it('adds no 100 g entry when three API portions include 100 g', () => {
    const result = selectQuickSizes({
      ...base,
      productServingQuickSize: size(120),
      productMeasureQuickSizes: [size(100), size(30)],
      commonPortionQuickSizes: [size(25), size(50), size(100), size(200)],
    });

    expect(result.map((item) => item.value)).toEqual([120, 100, 30]);
  });

  it('removes duplicate values, keeping the first occurrence', () => {
    const result = selectQuickSizes({
      ...base,
      databaseQuickSizes: [size(30, 'Egg'), size(30, 'Other egg')],
      productServingQuickSize: size(30, 'Serving'),
      productMeasureQuickSizes: [size(30, 'Measure')],
      commonPortionQuickSizes: [size(30, 'Common')],
    });

    expect(result).toEqual([size(30, 'Egg')]);
  });
});
