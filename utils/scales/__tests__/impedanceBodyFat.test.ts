import {
  bodyFatPercentFromImpedance,
  fatFreeMassKg,
  trainedFromActivityLevel,
} from '@/utils/scales/impedanceBodyFat';

describe('trainedFromActivityLevel', () => {
  it.each([
    [1, false],
    [2, false],
    [3, false],
    [4, true],
    [5, true],
  ])('activity level %p is trained: %p', (level, trained) => {
    expect(trainedFromActivityLevel(level)).toBe(trained);
  });
});

describe('fatFreeMassKg', () => {
  it('uses the general male equation', () => {
    const index = (175 * 175) / 528;
    const expected = -10.68 + 0.65 * index + 0.26 * 69.26 + 0.02 * 528;
    expect(
      fatFreeMassKg({ heightCm: 175, weightKg: 69.26, ohms: 528, male: true, trained: false })
    ).toBeCloseTo(expected, 10);
  });

  it('uses the general female equation', () => {
    const index = (165 * 165) / 600;
    const expected = -9.53 + 0.69 * index + 0.17 * 60 + 0.02 * 600;
    expect(
      fatFreeMassKg({ heightCm: 165, weightKg: 60, ohms: 600, male: false, trained: false })
    ).toBeCloseTo(expected, 10);
  });

  it('uses the trained equation with the male offset only for men', () => {
    const index = (170 * 170) / 528;
    const male = -2.261 + 0.327 * index + 0.525 * 69.47 + 5.462;
    const female = -2.261 + 0.327 * index + 0.525 * 69.47;
    expect(
      fatFreeMassKg({ heightCm: 170, weightKg: 69.47, ohms: 528, male: true, trained: true })
    ).toBeCloseTo(male, 10);
    expect(
      fatFreeMassKg({ heightCm: 170, weightKg: 69.47, ohms: 528, male: false, trained: true })
    ).toBeCloseTo(female, 10);
  });
});

describe('bodyFatPercentFromImpedance', () => {
  it('matches the Swift vector for a man (general equation)', () => {
    const percent = bodyFatPercentFromImpedance({
      heightCm: 175,
      weightKg: 69.26,
      ohms: 528,
      sex: 'male',
      trained: false,
    });
    expect(percent).not.toBeNull();
    expect(Math.abs((percent as number) - 19.7)).toBeLessThan(0.2);
  });

  it('matches the Swift vector for a woman', () => {
    const percent = bodyFatPercentFromImpedance({
      heightCm: 165,
      weightKg: 60,
      ohms: 600,
      sex: 'female',
      trained: false,
    });
    expect(Math.abs((percent as number) - 26.7)).toBeLessThan(0.2);
  });

  it('matches the Swift vectors for the trained equation', () => {
    const trained = bodyFatPercentFromImpedance({
      heightCm: 170,
      weightKg: 69.47,
      ohms: 528,
      sex: 'male',
      trained: true,
    });
    const untrained = bodyFatPercentFromImpedance({
      heightCm: 170,
      weightKg: 69.47,
      ohms: 528,
      sex: 'male',
      trained: false,
    });
    expect(Math.abs((trained as number) - 17.1)).toBeLessThan(0.2);
    expect(Math.abs((untrained as number) - 23.0)).toBeLessThan(0.2);
  });

  it('gives more fat for more resistance at the same size', () => {
    const low = bodyFatPercentFromImpedance({
      heightCm: 175,
      weightKg: 69.26,
      ohms: 528,
      sex: 'male',
      trained: false,
    });
    const high = bodyFatPercentFromImpedance({
      heightCm: 175,
      weightKg: 69.26,
      ohms: 650,
      sex: 'male',
      trained: false,
    });
    expect(high as number).toBeGreaterThan(low as number);
  });

  it('averages the male and female fat-free masses when sex is unknown', () => {
    const inputs = { heightCm: 175, weightKg: 69.26, ohms: 528, trained: false };
    const mean =
      (fatFreeMassKg({ ...inputs, male: true }) + fatFreeMassKg({ ...inputs, male: false })) / 2;
    const expected = (1 - mean / 69.26) * 100;
    expect(bodyFatPercentFromImpedance({ ...inputs, sex: null })).toBeCloseTo(expected, 10);
  });

  it('returns null for nonpositive height, weight or resistance', () => {
    const base = {
      heightCm: 175,
      weightKg: 69.26,
      ohms: 528,
      sex: 'male' as const,
      trained: false,
    };
    expect(bodyFatPercentFromImpedance({ ...base, heightCm: 0 })).toBeNull();
    expect(bodyFatPercentFromImpedance({ ...base, heightCm: -1 })).toBeNull();
    expect(bodyFatPercentFromImpedance({ ...base, weightKg: 0 })).toBeNull();
    expect(bodyFatPercentFromImpedance({ ...base, ohms: 0 })).toBeNull();
    expect(bodyFatPercentFromImpedance({ ...base, ohms: -5 })).toBeNull();
  });

  it('returns null when the result is implausibly low', () => {
    expect(
      bodyFatPercentFromImpedance({
        heightCm: 190,
        weightKg: 60,
        ohms: 500,
        sex: 'male',
        trained: false,
      })
    ).toBeNull();
  });

  it('returns null when the result is implausibly high', () => {
    expect(
      bodyFatPercentFromImpedance({
        heightCm: 130,
        weightKg: 100,
        ohms: 1000,
        sex: 'female',
        trained: false,
      })
    ).toBeNull();
  });

  it('returns null for the Swift vector where lean mass exceeds body weight', () => {
    expect(
      bodyFatPercentFromImpedance({
        heightCm: 230,
        weightKg: 45,
        ohms: 250,
        sex: 'male',
        trained: false,
      })
    ).toBeNull();
  });
});
