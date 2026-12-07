import { type BodyInput, formatBody } from '@/utils/coachContext/formatBody';

const DAY = new Date(2026, 11, 1, 8);

const METRIC: BodyInput = {
  units: 'metric',
  weight: { kg: 82.44, day: DAY },
  weightChange: { amount: -1.26, unit: 'kg', days: 28 },
  measurements: [],
  bodyFatPercent: null,
};

describe('formatBody', () => {
  it('returns null when there are no body readings', () => {
    expect(formatBody({ ...METRIC, weight: null, weightChange: null })).toBeNull();
  });

  it('short form includes weight, trend and compact readings', () => {
    const text = formatBody({
      ...METRIC,
      measurements: [{ label: 'Waist', value: 84, day: DAY }],
      bodyFatPercent: { value: 15.2, day: DAY },
    });

    expect(text?.short).toBe(
      [
        'Body, from the app (latest readings; use only these numbers):',
        '- Latest weight: 82.4 kg, weighed 2026-12-01 Tue.',
        '- Weight: down 1.3 kg over the last 28 days.',
        '- Waist: 84 cm; Body fat: 15.2%.',
      ].join('\n')
    );
  });

  it('long form adds measurements and body fat', () => {
    const text = formatBody({
      ...METRIC,
      measurements: [{ label: 'Waist', value: 84, day: DAY }],
      bodyFatPercent: { value: 15.2, day: DAY },
    });

    expect(text?.long).toContain('- Waist: 84 cm, measured 2026-12-01 Tue.');
    expect(text?.long).toContain('- Body fat: 15.2%, logged 2026-12-01 Tue.');
  });

  it('converts to imperial units with the unit written', () => {
    const text = formatBody({
      ...METRIC,
      units: 'imperial',
      measurements: [{ label: 'Waist', value: 84, day: DAY }],
    });

    expect(text?.short).toContain('Latest weight: 181.7 lbs');
    expect(text?.long).toContain('- Waist: 33.1 in, measured 2026-12-01 Tue.');
  });

  it('omits the trend when there is none', () => {
    const text = formatBody({ ...METRIC, weightChange: null });

    expect(text?.short.split('\n')).toHaveLength(2);
  });
});
