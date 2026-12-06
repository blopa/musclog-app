import fs from 'fs';
import path from 'path';

import { nutritionRules } from '@/utils/rules/nutrition';
import {
  assessReading,
  type BodyFatProfile,
  decideReading,
  hasProfileForEquationFat,
  hasProfileForImpedanceFat,
} from '@/utils/scales/readingPolicy';
import type { ScaleReadingDraft } from '@/utils/scales/types';

const rules = nutritionRules.scale;
const NOW = Date.UTC(2026, 11, 6);
const YEARS = 365.25 * 24 * 3600 * 1000;

const completeProfile: BodyFatProfile = {
  heightCm: 180,
  birthDate: NOW - 35 * YEARS,
  sex: 'male',
};

function draft(overrides: Partial<ScaleReadingDraft> = {}): ScaleReadingDraft {
  return {
    scaleDeviceId: 'device-1',
    adapter: 'QN Scale',
    measuredAt: NOW,
    fromScaleClock: false,
    fromMemory: false,
    weightKg: 80,
    impedanceOhm: 500,
    composition: {},
    userSlot: null,
    ...overrides,
  };
}

function assess(
  overrides: Partial<ScaleReadingDraft> = {},
  options: { profile?: BodyFatProfile; saveBodyFat?: boolean } = {}
) {
  return assessReading({
    draft: draft(overrides),
    rules,
    profile: options.profile ?? completeProfile,
    saveBodyFat: options.saveBodyFat ?? true,
    now: NOW,
  });
}

describe('assessReading weight', () => {
  it('accepts a plausible weight untouched', () => {
    const result = assess();

    expect(result.verdict).toEqual({ kind: 'accept' });
    expect(result.reading.weightKg).toBe(80);
    expect(result.dropped).toEqual([]);
    expect(result.bodyFatPercent).toBeNull();
  });

  it.each([
    [rules.weightKg.min - 0.1],
    [rules.weightKg.max + 0.1],
    [0],
    [-5],
    [Number.NaN],
    [Number.POSITIVE_INFINITY],
  ])('rejects %p kg', (weightKg) => {
    expect(assess({ weightKg }).verdict).toEqual({ kind: 'reject', reason: 'outOfRange' });
  });

  it('accepts both bounds', () => {
    expect(assess({ weightKg: rules.weightKg.min }).verdict.kind).toBe('accept');
    expect(assess({ weightKg: rules.weightKg.max }).verdict.kind).toBe('accept');
  });
});

describe('assessReading impedance', () => {
  it('keeps an impedance inside the bounds', () => {
    expect(assess({ impedanceOhm: rules.impedanceOhm.min }).reading.impedanceOhm).toBe(
      rules.impedanceOhm.min
    );
    expect(assess({ impedanceOhm: rules.impedanceOhm.max }).reading.impedanceOhm).toBe(
      rules.impedanceOhm.max
    );
  });

  it.each([[rules.impedanceOhm.min - 1], [rules.impedanceOhm.max + 1], [Number.NaN]])(
    'drops %p ohm and says so, keeping the weight',
    (impedanceOhm) => {
      const result = assess({ impedanceOhm });

      expect(result.verdict.kind).toBe('accept');
      expect(result.reading.impedanceOhm).toBeNull();
      expect(result.dropped).toContainEqual({ value: 'impedance', reason: 'implausibleImpedance' });
    }
  );

  it('does not report an impedance the scale never sent', () => {
    expect(assess({ impedanceOhm: null }).dropped).toEqual([]);
  });
});

describe('assessReading body fat', () => {
  it('keeps a scale estimate and returns it for user_metrics', () => {
    const result = assess({ composition: { bodyFat: { value: 21.4, method: 'scaleEstimate' } } });

    expect(result.reading.composition.bodyFat).toEqual({ value: 21.4, method: 'scaleEstimate' });
    expect(result.bodyFatPercent).toBe(21.4);
  });

  it('keeps an impedance estimate when the profile is complete', () => {
    const result = assess({ composition: { bodyFat: { value: 18, method: 'impedanceEstimate' } } });

    expect(result.bodyFatPercent).toBe(18);
  });

  it.each<[string, BodyFatProfile]>([
    ['no height', { ...completeProfile, heightCm: null }],
    ['a zero height', { ...completeProfile, heightCm: 0 }],
    ['no birthday', { ...completeProfile, birthDate: null }],
    ['an implausible birthday', { ...completeProfile, birthDate: NOW - 2 * YEARS }],
    ['no sex', { ...completeProfile, sex: null }],
    ['sex other', { ...completeProfile, sex: 'other' }],
  ])('drops an impedance estimate with %s and never guesses an age', (_label, profile) => {
    const result = assess(
      { composition: { bodyFat: { value: 18, method: 'impedanceEstimate' } } },
      { profile }
    );

    expect(result.reading.composition.bodyFat).toBeUndefined();
    expect(result.bodyFatPercent).toBeNull();
    expect(result.dropped).toContainEqual({ value: 'bodyFat', reason: 'noProfileForFat' });
    expect(result.verdict.kind).toBe('accept');
  });

  it('keeps an impedance equation estimate with height and sex and no birthday', () => {
    const result = assess(
      { composition: { bodyFat: { value: 18, method: 'impedanceEquation' } } },
      { profile: { heightCm: 180, birthDate: null, sex: 'female' } }
    );

    expect(result.reading.composition.bodyFat).toEqual({ value: 18, method: 'impedanceEquation' });
    expect(result.bodyFatPercent).toBe(18);
    expect(result.dropped).toEqual([]);
  });

  it.each<[string, BodyFatProfile]>([
    ['no height', { heightCm: null, birthDate: null, sex: 'male' }],
    ['a zero height', { heightCm: 0, birthDate: null, sex: 'male' }],
    ['no sex', { heightCm: 180, birthDate: null, sex: null }],
    ['sex other', { heightCm: 180, birthDate: null, sex: 'other' }],
  ])('drops an impedance equation estimate with %s as noProfileForFat', (_label, profile) => {
    const result = assess(
      { composition: { bodyFat: { value: 18, method: 'impedanceEquation' } } },
      { profile }
    );

    expect(result.bodyFatPercent).toBeNull();
    expect(result.dropped).toContainEqual({ value: 'bodyFat', reason: 'noProfileForFat' });
  });

  it('drops an implausible impedance equation value as implausibleValue', () => {
    const result = assess({ composition: { bodyFat: { value: 75, method: 'impedanceEquation' } } });

    expect(result.bodyFatPercent).toBeNull();
    expect(result.dropped).toContainEqual({ value: 'bodyFat', reason: 'implausibleValue' });
  });

  it('drops an impedance equation estimate when the per scale switch is off', () => {
    const result = assess(
      { composition: { bodyFat: { value: 18, method: 'impedanceEquation' } } },
      { saveBodyFat: false }
    );

    expect(result.bodyFatPercent).toBeNull();
    expect(result.dropped).toContainEqual({ value: 'bodyFat', reason: 'switchedOff' });
  });

  it('does not need a profile for the scale own estimate', () => {
    const result = assess(
      { composition: { bodyFat: { value: 25, method: 'scaleEstimate' } } },
      { profile: { heightCm: null, birthDate: null, sex: null } }
    );

    expect(result.bodyFatPercent).toBe(25);
  });

  it.each([[4.9], [60.1], [0], [-3], [Number.NaN]])(
    'drops an out of range body fat of %p',
    (value) => {
      const result = assess({ composition: { bodyFat: { value, method: 'scaleEstimate' } } });

      expect(result.bodyFatPercent).toBeNull();
      expect(result.dropped).toContainEqual({ value: 'bodyFat', reason: 'implausibleValue' });
    }
  );

  it('drops body fat when the per scale switch is off and keeps everything else', () => {
    const result = assess(
      {
        composition: {
          bodyFat: { value: 22, method: 'scaleEstimate' },
          muscleMass: { value: 35, method: 'scaleEstimate' },
        },
      },
      { saveBodyFat: false }
    );

    expect(result.bodyFatPercent).toBeNull();
    expect(result.dropped).toContainEqual({ value: 'bodyFat', reason: 'switchedOff' });
    expect(result.reading.composition.muscleMass).toEqual({ value: 35, method: 'scaleEstimate' });
  });

  it('never keeps a body fat that claims to be measured', () => {
    const result = assess({ composition: { bodyFat: { value: 20, method: 'measured' } } });

    expect(result.bodyFatPercent).toBeNull();
    expect(result.dropped).toContainEqual({ value: 'bodyFat', reason: 'methodNotAllowed' });
  });

  it('never keeps a body fat computed from BMI, whatever the adapter calls it', () => {
    const result = assess({
      composition: { bodyFat: { value: 24, method: 'bmiEstimate' as never } },
    });

    expect(result.bodyFatPercent).toBeNull();
    expect(result.reading.composition.bodyFat).toBeUndefined();
    expect(result.dropped).toContainEqual({ value: 'bodyFat', reason: 'unknownMethod' });
  });
});

describe('assessReading other composition values', () => {
  it('keeps scale-provided values in the ledger only', () => {
    const result = assess({
      composition: {
        muscleMass: { value: 36.2, method: 'scaleEstimate' },
        water: { value: 55, method: 'measured' },
        visceralFat: { value: 8, method: 'scaleEstimate' },
      },
    });

    expect(Object.keys(result.reading.composition).sort()).toEqual([
      'muscleMass',
      'visceralFat',
      'water',
    ]);
    expect(result.bodyFatPercent).toBeNull();
  });

  it('drops a value derived from impedance by us, an unknown method and a negative value', () => {
    const result = assess({
      composition: {
        leanMass: { value: 60, method: 'impedanceEstimate' },
        boneMass: { value: 3, method: 'guess' as never },
        muscleMass: { value: -1, method: 'scaleEstimate' },
      },
    });

    expect(result.reading.composition).toEqual({});
    expect(result.dropped).toEqual(
      expect.arrayContaining([
        { value: 'muscleMass', reason: 'implausibleValue' },
        { value: 'leanMass', reason: 'methodNotAllowed' },
        { value: 'boneMass', reason: 'unknownMethod' },
      ])
    );
  });

  it('does not mutate the draft it was given', () => {
    const original = draft({ impedanceOhm: 5000 });
    const snapshot = JSON.stringify(original);
    assessReading({
      draft: original,
      rules,
      profile: completeProfile,
      saveBodyFat: true,
      now: NOW,
    });

    expect(JSON.stringify(original)).toBe(snapshot);
  });
});

describe('hasProfileForImpedanceFat', () => {
  it('needs height, an acceptable birthday and a binary sex', () => {
    expect(hasProfileForImpedanceFat(completeProfile, NOW)).toBe(true);
    expect(hasProfileForImpedanceFat({ ...completeProfile, sex: 'female' }, NOW)).toBe(true);
    expect(hasProfileForImpedanceFat({ ...completeProfile, heightCm: Number.NaN }, NOW)).toBe(
      false
    );
  });
});

describe('hasProfileForEquationFat', () => {
  it('needs height and a binary sex, never a birthday', () => {
    expect(hasProfileForEquationFat({ heightCm: 170, birthDate: null, sex: 'male' })).toBe(true);
    expect(hasProfileForEquationFat({ heightCm: 170, birthDate: null, sex: 'female' })).toBe(true);
    expect(hasProfileForEquationFat({ heightCm: null, birthDate: null, sex: 'male' })).toBe(false);
    expect(hasProfileForEquationFat({ heightCm: 170, birthDate: null, sex: null })).toBe(false);
    expect(hasProfileForEquationFat({ heightCm: -1, birthDate: null, sex: 'male' })).toBe(false);
  });
});

describe('decideReading', () => {
  const accepted = assess();
  const rejected = assess({ weightKg: 5 });

  it('saves a clean reading', () => {
    expect(decideReading({ assessment: accepted, duplicate: null, household: null })).toEqual({
      kind: 'save',
    });
  });

  it('rejects before anything else', () => {
    expect(
      decideReading({
        assessment: rejected,
        duplicate: { kind: 'duplicate', of: 'reading' },
        household: { farFromLast: true, deltaKg: 9, thresholdKg: 3 },
      })
    ).toEqual({ kind: 'reject', reason: 'outOfRange' });
  });

  it('prefers a duplicate over a household review', () => {
    expect(
      decideReading({
        assessment: accepted,
        duplicate: { kind: 'duplicate', of: 'deletedMetric' },
        household: { farFromLast: true, deltaKg: 9, thresholdKg: 3 },
      })
    ).toEqual({ kind: 'duplicate', of: 'deletedMetric' });
  });

  it('asks the person when the weight is far from the last one', () => {
    expect(
      decideReading({
        assessment: accepted,
        duplicate: null,
        household: { farFromLast: true, deltaKg: 9, thresholdKg: 3 },
      })
    ).toEqual({ kind: 'review', reason: 'farFromLast' });
  });

  it('saves when the weight is near the last one or there is none', () => {
    expect(
      decideReading({
        assessment: accepted,
        duplicate: null,
        household: { farFromLast: false, deltaKg: 1, thresholdKg: 3 },
      })
    ).toEqual({ kind: 'save' });
  });

  it('does not hold a reading back because body fat was dropped', () => {
    const noFat = assess(
      { composition: { bodyFat: { value: 18, method: 'impedanceEstimate' } } },
      { profile: { heightCm: null, birthDate: null, sex: null } }
    );

    expect(decideReading({ assessment: noFat, duplicate: null, household: null })).toEqual({
      kind: 'save',
    });
  });
});

describe('source guard', () => {
  const source = fs.readFileSync(path.join(__dirname, '..', 'readingPolicy.ts'), 'utf8');

  it.each(['ASSUMED_AGE', 'ageForCalculations', 'getAge'])('never mentions %s', (name) => {
    expect(source).not.toContain(name);
  });
});
