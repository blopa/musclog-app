import { MS_PER_SOLAR_DAY } from '@/utils/calendarDate';
import {
  bodyMetricSource,
  canSkipBodyScreen,
  freshBodyFat,
  type HealthProfile,
  toDisplayPrefill,
} from '@/utils/healthProfilePrefill';

const NOW = Date.UTC(2026, 11, 16, 12, 0, 0);
const daysAgo = (days: number) => NOW - days * MS_PER_SOLAR_DAY;

const baseProfile = (overrides: Partial<HealthProfile> = {}): HealthProfile => ({
  weight: { kg: 72, measuredAtMs: daysAgo(10), externalId: 'w-1' },
  height: { cm: 178, measuredAtMs: daysAgo(1500), externalId: 'h-1' },
  ...overrides,
});

describe('healthProfilePrefill', () => {
  describe('canSkipBodyScreen', () => {
    it('skips when weight is recent and height is present even if height is years old', () => {
      expect(canSkipBodyScreen(baseProfile(), NOW)).toBe(true);
    });

    it('skips even when gender is unknown', () => {
      expect(canSkipBodyScreen(baseProfile({ gender: undefined }), NOW)).toBe(true);
    });

    it('does not skip when weight is older than skipMaxWeightAgeDays', () => {
      const stale = baseProfile({
        weight: { kg: 72, measuredAtMs: daysAgo(91), externalId: 'w-old' },
      });
      expect(canSkipBodyScreen(stale, NOW)).toBe(false);
    });

    it('skips right at the 90-day boundary', () => {
      const boundary = baseProfile({
        weight: { kg: 72, measuredAtMs: daysAgo(90), externalId: 'w-90' },
      });
      expect(canSkipBodyScreen(boundary, NOW)).toBe(true);
    });

    it('does not skip when height or weight is missing', () => {
      expect(canSkipBodyScreen(baseProfile({ height: undefined }), NOW)).toBe(false);
      expect(canSkipBodyScreen(baseProfile({ weight: undefined }), NOW)).toBe(false);
    });

    it('does not skip when weight or height is outside bodyLimits', () => {
      expect(
        canSkipBodyScreen(baseProfile({ weight: { kg: 10, measuredAtMs: daysAgo(1) } }), NOW)
      ).toBe(false);
      expect(
        canSkipBodyScreen(baseProfile({ height: { cm: 50, measuredAtMs: daysAgo(1) } }), NOW)
      ).toBe(false);
    });

    it('does not skip when date of birth is under 16 so BirthdayNotes can show', () => {
      const dob14 = Date.UTC(2012, 5, 1);
      expect(canSkipBodyScreen(baseProfile({ dateOfBirthMs: dob14 }), NOW)).toBe(false);
    });

    it('skips when date of birth is 16 or older', () => {
      const dob25 = Date.UTC(2001, 5, 1);
      expect(canSkipBodyScreen(baseProfile({ dateOfBirthMs: dob25 }), NOW)).toBe(true);
    });
  });

  describe('freshBodyFat', () => {
    it('returns body fat within bodyFatMaxAgeDays and omits older readings', () => {
      const fresh = { pct: 18.5, measuredAtMs: daysAgo(30), externalId: 'bf-1' };
      const stale = { pct: 18.5, measuredAtMs: daysAgo(120), externalId: 'bf-2' };

      expect(freshBodyFat({ bodyFat: fresh }, NOW)).toEqual(fresh);
      expect(freshBodyFat({ bodyFat: stale }, NOW)).toBeUndefined();
    });
  });

  describe('toDisplayPrefill', () => {
    it('formats metric and imperial values and omits implausible readings', () => {
      expect(
        toDisplayPrefill(
          baseProfile({ bodyFat: { pct: 16.44, measuredAtMs: daysAgo(2) } }),
          'metric'
        )
      ).toEqual({
        weight: '72',
        height: '178',
        bodyFat: 16.4,
      });

      const imperial = toDisplayPrefill(baseProfile(), 'imperial');
      expect(Number(imperial.weight)).toBeCloseTo(158.7, 1);
      expect(Number(imperial.height)).toBeCloseTo(70.1, 1);

      expect(
        toDisplayPrefill(
          {
            weight: { kg: 5, measuredAtMs: daysAgo(1) },
            height: { cm: 350, measuredAtMs: daysAgo(1) },
          },
          'metric'
        )
      ).toEqual({ weight: '', height: '', bodyFat: null });
    });
  });

  describe('bodyMetricSource', () => {
    it('preserves Health externalId and measuredAtMs when untouched', () => {
      const reading = { measuredAtMs: daysAgo(10), externalId: 'hc-123' };
      expect(
        bodyMetricSource({
          entered: 72,
          reading,
          readingValue: 72.1,
          touched: false,
          nowMs: NOW,
        })
      ).toEqual({
        value: 72.1,
        date: daysAgo(10),
        externalId: 'hc-123',
      });
    });

    it('uses entered value and now without externalId when touched', () => {
      const reading = { measuredAtMs: daysAgo(10), externalId: 'hc-123' };
      expect(
        bodyMetricSource({
          entered: 74,
          reading,
          readingValue: 72.1,
          touched: true,
          nowMs: NOW,
        })
      ).toEqual({
        value: 74,
        date: NOW,
      });
    });
  });
});
