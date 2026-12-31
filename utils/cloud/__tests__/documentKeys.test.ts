import {
  bucketOf,
  dayAtOffset,
  FOOD_BUCKETS,
  foodBucket,
  monthOfDay,
} from '@/utils/cloud/documentKeys';

describe('dayAtOffset', () => {
  const lateEvening = Date.UTC(2026, 11, 31, 23, 30);
  const earlyMorning = Date.UTC(2027, 0, 1, 0, 30);

  it('moves to the next day when a positive offset crosses midnight', () => {
    expect(dayAtOffset(lateEvening, 60)).toBe('2027-01-01');
  });

  it('moves to the previous day when a negative offset crosses midnight', () => {
    expect(dayAtOffset(earlyMorning, -60)).toBe('2026-12-31');
  });

  it('keeps the UTC day when the offset does not cross midnight', () => {
    expect(dayAtOffset(lateEvening, 0)).toBe('2026-12-31');
    expect(dayAtOffset(earlyMorning, -30)).toBe('2027-01-01');
  });
});

describe('monthOfDay', () => {
  it('is the year and month of a day key', () => {
    expect(monthOfDay('2026-12-31')).toBe('2026-12');
  });
});

describe('bucketOf', () => {
  it.each([
    ['3f2b8c1e-9a4d-4e7a-b1c2-0d5e6f7a8b9c', '02'],
    ['fx-Barbell_Bench_Press_-_Medium_Grip', '08'],
    ['openfood:3017620425035', '13'],
  ])('keeps %s in the bucket already stored on the server', (id, bucket) => {
    expect(foodBucket(id)).toBe(bucket);
  });

  it('is always two digits and below the bucket count', () => {
    for (const buckets of [1, 7, FOOD_BUCKETS, 100]) {
      for (let index = 0; index < 200; index += 1) {
        const bucket = bucketOf(`id-${index}`, buckets);
        expect(bucket).toMatch(/^\d{2}$/);
        expect(Number(bucket)).toBeLessThan(buckets);
      }
    }
  });

  it('spreads a thousand ids over every food bucket', () => {
    const used = new Set(Array.from({ length: 1000 }, (_, index) => foodBucket(`food-${index}`)));
    expect(used.size).toBe(FOOD_BUCKETS);
  });
});
