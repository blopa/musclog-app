import { buildMetricEntryRows, markTouched } from '@/utils/userMetricEntry';

const DAY = new Date(2026, 10, 26).getTime();
const draft = { weight: 70, bodyFat: 15, height: 170, mood: 3 };
const base = { draft, units: 'metric' as const, date: DAY, timezone: 'UTC' };

describe('markTouched', () => {
  it('adds a field once and keeps the order it was first touched', () => {
    const once = markTouched([], 'height');
    const twice = markTouched(once, 'weight');

    expect(markTouched(twice, 'height')).toBe(twice);
    expect(twice).toEqual(['height', 'weight']);
  });
});

describe('buildMetricEntryRows', () => {
  it('creates nothing when nothing was filled in', () => {
    expect(buildMetricEntryRows({ ...base, touched: [] })).toEqual([]);
  });

  it('creates only the touched rows, in a fixed order', () => {
    const rows = buildMetricEntryRows({ ...base, touched: ['mood', 'weight'] });

    expect(rows.map((row) => row.type)).toEqual(['weight', 'mood']);
  });

  it('stores metric values with their stored units', () => {
    const rows = buildMetricEntryRows({
      ...base,
      touched: ['weight', 'body_fat', 'height', 'mood'],
    });

    expect(rows).toEqual([
      { type: 'weight', value: 70, unit: 'kg', date: DAY, timezone: 'UTC' },
      { type: 'body_fat', value: 15, unit: '%', date: DAY, timezone: 'UTC' },
      { type: 'height', value: 170, unit: 'cm', date: DAY, timezone: 'UTC' },
      { type: 'mood', value: 3, unit: '', date: DAY, timezone: 'UTC' },
    ]);
  });

  it('converts imperial entries to kilograms and centimetres', () => {
    const rows = buildMetricEntryRows({
      ...base,
      units: 'imperial',
      draft: { weight: 180, bodyFat: 15, height: 70, mood: 3 },
      touched: ['weight', 'height'],
    });

    expect(rows[0]).toMatchObject({ type: 'weight', unit: 'kg' });
    expect(rows[0].value).toBeCloseTo(81.65, 2);
    expect(rows[1]).toMatchObject({ type: 'height', unit: 'cm' });
    expect(rows[1].value).toBeCloseTo(177.8, 1);
  });

  it('puts a trimmed note on every row and leaves a blank one out', () => {
    const withNote = buildMetricEntryRows({
      ...base,
      touched: ['weight', 'mood'],
      note: '  after training  ',
    });
    const blank = buildMetricEntryRows({ ...base, touched: ['weight'], note: '   ' });

    expect(withNote.map((row) => row.note)).toEqual(['after training', 'after training']);
    expect('note' in blank[0]).toBe(false);
  });
});
