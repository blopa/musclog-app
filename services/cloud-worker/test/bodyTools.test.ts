import { describe, expect, it } from 'vitest';

import { bodyMonth, lunch, NOW, rowsOf, settings, setUp, TODAY, weighIn } from './fakes/rows';

type Claude = Awaited<ReturnType<typeof setUp>>['claude'];

const weighInsOn = async (claude: Claude, day: string = TODAY): Promise<any[]> =>
  (await claude.call('get_day', { day })).weigh_ins;

const logKg = async (claude: Claude, weight = 72.5): Promise<string> =>
  (await claude.call('log_weight', { weight, unit: 'kg' })).entry_id;

describe('log_weight', () => {
  it('stores kilograms as given at local midnight of the day', async () => {
    const { claude, phone } = await setUp('ana');

    const logged = await claude.call('log_weight', { weight: 72.5, unit: 'kg' });
    const [row] = rowsOf(await phone.sync(), 'body_month', '2026-01', 'user_metrics');

    expect(logged).toEqual({
      entry_id: `weight:2026-01:${row?.id}`,
      day: TODAY,
      weight: 72.5,
      unit: 'kg',
      already_logged: false,
    });
    expect(row).toMatchObject({
      type: 'weight',
      value: 72.5,
      unit: 'kg',
      date: Date.parse('2026-01-14T23:00:00Z'),
      timezone: '+01:00',
      via: 'assistant',
      created_at: NOW,
      updated_at: NOW,
    });
    expect(await weighInsOn(claude)).toEqual([
      { entry_id: logged.entry_id, day: TODAY, weight: 72.5, unit: 'kg' },
    ]);
  });

  it('converts pounds and answers in pounds', async () => {
    const { claude, phone } = await setUp('ana');

    const logged = await claude.call('log_weight', { weight: 160, unit: 'lb' });
    const [row] = rowsOf(await phone.sync(), 'body_month', '2026-01', 'user_metrics');

    expect(logged).toMatchObject({ weight: 160, unit: 'lb' });
    expect(row?.value).toBeCloseTo(72.5747792, 6);
    expect(row?.unit).toBe('kg');
  });

  it('adds nothing when repeated within a minute', async () => {
    const { claude, cloud } = await setUp('ana');
    const first = await logKg(claude);
    cloud.advance(59_000);

    const second = await claude.call('log_weight', { weight: 72.5, unit: 'kg' });

    expect(second).toMatchObject({ entry_id: first, already_logged: true });
    expect(await weighInsOn(claude)).toHaveLength(1);
  });

  it.each([
    ['after a minute', 61_000, 72.5],
    ['with another value', 0, 72.6],
  ])('adds a second weigh-in %s', async (_, wait, weight) => {
    const { claude, cloud } = await setUp('ana');
    await logKg(claude);
    cloud.advance(wait);

    const second = await claude.call('log_weight', { weight, unit: 'kg' });

    expect(second.already_logged).toBe(false);
    expect(await weighInsOn(claude)).toHaveLength(2);
  });

  it.each([30, 300])('accepts %s kg', async (weight) => {
    const { claude } = await setUp('ana');

    expect((await claude.call('log_weight', { weight, unit: 'kg' })).weight).toBe(weight);
  });

  it.each([
    ['below the lower limit', { weight: 29.9, unit: 'kg' }],
    ['above the upper limit', { weight: 300.1, unit: 'kg' }],
    ['below the limit once converted', { weight: 60, unit: 'lb' }],
    ['on a future day', { weight: 72, unit: 'kg', day: '2026-01-16' }],
    ['more than 366 days back', { weight: 72, unit: 'kg', day: '2025-01-13' }],
    ['with no unit', { weight: 72 }],
  ])('refuses a weight %s and writes nothing', async (_, args) => {
    const { claude, phone } = await setUp('ana');

    await claude.refusal('log_weight', args);

    expect((await phone.sync()).documents).toEqual([]);
  });
});

describe('changing a weigh-in', () => {
  it('changes the value', async () => {
    const { claude, phone } = await setUp('ana');
    const entryId = await logKg(claude);

    const changed = await claude.call('update_entry', {
      entry_id: entryId,
      weight: 150,
      unit: 'lb',
    });
    const [row] = rowsOf(await phone.sync(), 'body_month', '2026-01', 'user_metrics');

    expect(changed).toEqual({ entry_id: entryId, day: TODAY, weight: 150, unit: 'lb' });
    expect(row?.value).toBeCloseTo(68.0388555, 6);
    expect(row?.updated_at).toBe(NOW + 1);
  });

  it('moves it to another month, leaving a tombstone behind', async () => {
    const { claude, phone } = await setUp('ana');
    const entryId = await logKg(claude);
    const id = entryId.split(':')[2];

    const moved = await claude.call('update_entry', { entry_id: entryId, day: '2025-12-31' });
    const reply = await phone.sync();

    expect(moved).toMatchObject({
      entry_id: `weight:2025-12:${id}`,
      day: '2025-12-31',
      weight: 72.5,
    });
    expect(rowsOf(reply, 'body_month', '2026-01', 'user_metrics')).toEqual([
      { id, updated_at: expect.any(Number), gone: 'moved' },
    ]);
    expect(rowsOf(reply, 'body_month', '2025-12', 'user_metrics')).toEqual([
      expect.objectContaining({ id, value: 72.5, date: Date.parse('2025-12-30T23:00:00Z') }),
    ]);
    expect(await weighInsOn(claude)).toEqual([]);
    expect(await weighInsOn(claude, '2025-12-31')).toHaveLength(1);
  });

  it.each([
    ['a weight without its unit', { weight: 70 }],
    ['a unit alone', { unit: 'kg' }],
    ['nothing', {}],
    ['a weight above the limit', { weight: 301, unit: 'kg' }],
    ['a future day', { day: '2026-01-16' }],
  ])('refuses %s', async (_, change) => {
    const { claude } = await setUp('ana');
    const entryId = await logKg(claude);

    await claude.refusal('update_entry', { entry_id: entryId, ...change });

    expect(await weighInsOn(claude)).toEqual([expect.objectContaining({ weight: 72.5 })]);
  });

  it('answers in the unit of the person when they name none', async () => {
    const { claude, phone } = await setUp('ana');
    await phone.sync([settings({ unit_system: 'imperial' })]);
    const entryId = await logKg(claude, 80);

    const moved = await claude.call('update_entry', { entry_id: entryId, day: '2026-01-14' });
    const { deleted } = await claude.call('delete_entry', { entry_id: moved.entry_id });

    expect(moved).toMatchObject({ weight: 176.37, unit: 'lb' });
    expect(deleted).toMatchObject({ weight: 176.37, unit: 'lb' });
  });

  it.each([{ grams: 100 }, { meal: 'lunch' }, { time: '08:00' }, { protein_g: 3 }])(
    'refuses what belongs to a food entry: %j',
    async (change) => {
      const { claude } = await setUp('ana');
      const entryId = await logKg(claude);

      const refusal = await claude.refusal('update_entry', {
        entry_id: entryId,
        weight: 70,
        unit: 'kg',
        ...change,
      });

      expect(refusal).toContain('only weight, unit and day');
      expect(await weighInsOn(claude)).toEqual([expect.objectContaining({ weight: 72.5 })]);
    }
  );

  it('does not put a body weight on a food entry', async () => {
    const { claude } = await setUp('ana');
    const { entries } = await claude.call('log_food', lunch());

    const refusal = await claude.refusal('update_entry', {
      entry_id: entries[0].entry_id,
      grams: 100,
      weight: 70,
      unit: 'kg',
    });

    expect(refusal).toContain('belong to a weigh-in');
  });

  it('deletes it, once', async () => {
    const { claude, phone } = await setUp('ana');
    const entryId = await logKg(claude);

    const { deleted } = await claude.call('delete_entry', { entry_id: entryId });
    const rows = rowsOf(await phone.sync(), 'body_month', '2026-01', 'user_metrics');

    expect(deleted).toEqual({ entry_id: entryId, day: TODAY, weight: 72.5, unit: 'kg' });
    expect(rows).toEqual([{ id: entryId.split(':')[2], updated_at: NOW + 1, gone: 'deleted' }]);
    expect(await weighInsOn(claude)).toEqual([]);
    await claude.refusal('delete_entry', { entry_id: entryId });
  });

  it('refuses another body measurement as a weigh-in', async () => {
    const { claude, phone } = await setUp('ana');
    await phone.sync([
      bodyMonth('2026-01', { weighIns: [weighIn('waist', TODAY, 80, { type: 'waist' })] }),
    ]);

    await claude.refusal('delete_entry', { entry_id: 'weight:2026-01:waist' });

    expect(
      rowsOf(await phone.sync([], { since: 0 }), 'body_month', '2026-01', 'user_metrics')
    ).toEqual([expect.not.objectContaining({ gone: expect.anything() })]);
  });
});
