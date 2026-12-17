import { MS_PER_SOLAR_DAY } from '@/utils/calendarDate';
import { typedValue } from '@/utils/healthProfilePrefill';
import {
  EMPTY_QUICK_BODY_FORM,
  healthNoteFor,
  type QuickBodyForm,
  toQuickBodyProfileInput,
  withHealthProfile,
} from '@/utils/quickBodyForm';

const NOW = Date.UTC(2026, 11, 16, 12, 0, 0);
const daysAgo = (days: number) => NOW - days * MS_PER_SOLAR_DAY;

const weight = { value: 72, date: daysAgo(5), externalId: 'w' };
const height = { value: 178, date: daysAgo(900), externalId: 'h' };

const form = (overrides: Partial<QuickBodyForm> = {}): QuickBodyForm => ({
  ...EMPTY_QUICK_BODY_FORM,
  weight: typedValue('80'),
  height: typedValue('180'),
  ...overrides,
});

describe('withHealthProfile', () => {
  it('replaces only what Health knows', () => {
    const birthday = new Date(2000, 4, 1);
    const next = withHealthProfile(form({ gender: 'female', birthday }), { weight }, 'metric', NOW);

    expect(next.weight).toEqual({ value: '72', origin: weight });
    expect(next.height).toEqual(typedValue('180'));
    expect(next.gender).toBe('female');
    expect(next.genderFromHealth).toBe(false);
    expect(next.birthday).toBe(birthday);
  });

  it('takes the gender and birthday Health reports', () => {
    const next = withHealthProfile(
      form({ gender: 'female' }),
      { gender: 'male', dateOfBirthMs: new Date(1990, 0, 2).getTime() },
      'metric',
      NOW
    );

    expect(next.gender).toBe('male');
    expect(next.genderFromHealth).toBe(true);
    expect(next.birthday).toEqual(new Date(1990, 0, 2));
  });
});

describe('toQuickBodyProfileInput', () => {
  it('needs both a usable weight and height', () => {
    expect(toQuickBodyProfileInput(form({ height: typedValue('') }), 'metric', NOW)).toBeNull();
    expect(toQuickBodyProfileInput(form({ weight: typedValue('900') }), 'metric', NOW)).toBeNull();
  });

  it('saves typed values as measured now, in metric', () => {
    const input = toQuickBodyProfileInput(
      form({ weight: typedValue('200'), height: typedValue('70') }),
      'imperial',
      NOW
    );

    expect(input?.weight?.value).toBeCloseTo(90.72, 2);
    expect(input?.height?.value).toBeCloseTo(177.8, 2);
    expect(input?.weight?.date).toBe(NOW);
    expect(input?.healthSource).toBeUndefined();
  });

  it('does not save a stored value again', () => {
    const input = toQuickBodyProfileInput(
      form({ weight: { value: '80', origin: 'stored' } }),
      'metric',
      NOW
    );

    expect(input?.weight).toBeUndefined();
    expect(input?.height).toEqual({ value: 180, date: NOW });
  });

  it('keeps the Health readings and names them as the source', () => {
    const input = toQuickBodyProfileInput(
      withHealthProfile(EMPTY_QUICK_BODY_FORM, { weight, height }, 'imperial', NOW),
      'imperial',
      NOW
    );

    expect(input?.weight).toEqual(weight);
    expect(input?.height).toEqual(height);
    expect(input?.healthSource).toEqual({
      weightKg: 72,
      heightCm: 178,
      weightMeasuredAtMs: weight.date,
    });
  });
});

describe('healthNoteFor', () => {
  it('says what Health left out or what is too old to skip on', () => {
    expect(healthNoteFor({}, NOW)).toBe('noData');
    expect(healthNoteFor({ height }, NOW)).toBe('foundHeightOnly');
    expect(healthNoteFor({ weight }, NOW)).toBe('foundWeightOnly');
    expect(healthNoteFor({ weight: { ...weight, date: daysAgo(200) }, height }, NOW)).toBe(
      'staleWeight'
    );
    expect(healthNoteFor({ weight, height }, NOW)).toBeNull();
  });
});
