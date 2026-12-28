import { repairMilligramsAsGrams } from '@/utils/mgAsGrams';

describe('repairMilligramsAsGrams', () => {
  it('divides values above the per-nutrient limits by 1000', () => {
    expect(
      repairMilligramsAsGrams({ sodium: 500, potassium: 160, calcium: 140, cholesterol: 12 })
    ).toEqual({ sodium: 0.5, potassium: 0.16, calcium: 0.14, cholesterol: 0.012 });
  });

  it('leaves values at or below the limits alone', () => {
    expect(
      repairMilligramsAsGrams({ sodium: 38.8, potassium: 55, calcium: 45, cholesterol: 4 })
    ).toBeUndefined();
  });

  it('returns undefined when nothing changes', () => {
    expect(repairMilligramsAsGrams({ sugar: 1, iron: 2 })).toBeUndefined();
    expect(repairMilligramsAsGrams({})).toBeUndefined();
  });

  it('does not touch other keys such as iron and zinc', () => {
    expect(repairMilligramsAsGrams({ iron: 140, zinc: 9000, sodium: 400 })).toEqual({
      iron: 140,
      zinc: 9000,
      sodium: 0.4,
    });
  });

  it('does not mutate its input', () => {
    const micros = { sodium: 500, calcium: 140 };
    repairMilligramsAsGrams(micros);
    expect(micros).toEqual({ sodium: 500, calcium: 140 });
  });

  it('divides any positive sodium and leaves zero when the sodium limit is 0', () => {
    expect(repairMilligramsAsGrams({ sodium: 3 }, 0)).toEqual({ sodium: 0.003 });
    expect(repairMilligramsAsGrams({ sodium: 0 }, 0)).toBeUndefined();
  });
});
