import { describe, expect, it } from 'vitest';

import {
  bodyMonth,
  diary,
  diaryLog,
  goal,
  goals,
  midnight,
  oats,
  lunch,
  row,
  settings,
  setUp,
  TODAY,
  weighIn,
  workout,
} from './fakes/rows';

const GOAL_TARGETS = {
  calories_kcal: 2200,
  protein_g: 150,
  net_carbs_g: 230,
  fat_g: 70,
  fiber_g: 30,
};

const period = (columns: Record<string, string | number> = {}) =>
  row('period', {
    nutrition_goal_id: 'goal',
    total_calories: 2500,
    protein: 160,
    carbs: 280,
    fats: 80,
    fiber: 35,
    effective_from: midnight('2026-01-12'),
    effective_until: midnight('2026-01-19'),
    ...columns,
  });

const loggedOn = (day: string, calories: number, columns: Record<string, string | number> = {}) =>
  diary(
    day,
    diaryLog(`log-${day}`, {
      logged_calories: calories,
      date: Date.parse(`${day}T11:00:00Z`),
      ...columns,
    })
  );

describe('get_day', () => {
  it('adds up the day with net carbs and counts per serving entries by servings', async () => {
    const { claude, phone } = await setUp('ana');
    await phone.sync([
      diary(
        TODAY,
        diaryLog('rice', { amount: 200, logged_carbs: 28, logged_fiber: 8 }),
        diaryLog('bar', {
          amount: 2,
          snapshot_basis: 'per_serving',
          logged_calories: 210,
          logged_protein: 20,
          logged_carbs: 22,
          logged_fat: 7,
          logged_fiber: 2,
          logged_meal_name: 'Snack box',
          date: Date.parse(`${TODAY}T08:00:00Z`),
        })
      ),
    ]);

    const { food } = await claude.call('get_day');

    expect(food.totals).toEqual({
      calories_kcal: 680,
      protein_g: 46,
      net_carbs_g: 80,
      fat_g: 16,
      fiber_g: 20,
    });
    expect(food.entries).toEqual([
      expect.objectContaining({ part_of: 'Snack box', servings: 2, time: '09:00' }),
      expect.objectContaining({ grams: 200, net_carbs_g: 40, time: '12:00' }),
    ]);
  });

  it('gives the targets of the open goal', async () => {
    const { claude, phone } = await setUp('ana');
    await phone.sync([goals([goal()])]);

    expect((await claude.call('get_day')).food.targets).toEqual(GOAL_TARGETS);
  });

  it.each([
    ['covers the day', period(), 2500],
    ['has ended', period({ effective_until: midnight('2026-01-15') }), 2200],
    ['has not started', period({ effective_from: midnight('2026-01-16') }), 2200],
    ['belongs to another goal', period({ nutrition_goal_id: 'old' }), 2200],
  ])('uses the right target when a target period %s', async (_, target, calories) => {
    const { claude, phone } = await setUp('ana');
    await phone.sync([goals([goal()], [target])]);

    expect((await claude.call('get_day')).food.targets.calories_kcal).toBe(calories);
  });

  it.each([
    ['there is no goal', []],
    ['the goal ended', [goal({ effective_until: midnight('2026-01-10') })]],
    ['the goal is newer than the day', [goal({ created_at: midnight('2026-01-16') })]],
  ])('gives no targets when %s', async (_, nutritionGoals) => {
    const { claude, phone } = await setUp('ana');
    await phone.sync([goals(nutritionGoals)]);

    expect((await claude.call('get_day')).food.targets).toBeUndefined();
  });

  it('notes that daily targets may differ in the app', async () => {
    const { claude, phone } = await setUp('ana');
    await phone.sync([goals([goal({ target_mode: 'daily' })])]);

    expect((await claude.call('get_day')).food.targets).toEqual({
      ...GOAL_TARGETS,
      note: expect.stringContaining('every day'),
    });
  });

  it('leaves targets out and says so for intuitive eating', async () => {
    const { claude, phone } = await setUp('ana');
    await phone.sync([goals([goal()]), settings({ intuitive_eating_mode: 'true' })]);

    const day = await claude.call('get_day');
    const summary = await claude.call('get_summary');

    expect(day.food.targets).toBeUndefined();
    expect(day.note).toContain('hides calorie');
    expect(summary.food.targets).toBeUndefined();
    expect(summary.note).toContain('hides calorie');
  });

  it('shows the weigh-ins of that day in the unit of the person', async () => {
    const { claude, phone } = await setUp('ana');
    await phone.sync([
      settings({ unit_system: 'imperial' }),
      bodyMonth('2026-01', {
        weighIns: [weighIn('today', TODAY, 80), weighIn('before', '2026-01-14', 81)],
      }),
    ]);

    const day = await claude.call('get_day');

    expect(day.weight_unit).toBe('lb');
    expect(day.weigh_ins).toEqual([
      { entry_id: 'weight:2026-01:today', day: TODAY, weight: 176.37, unit: 'lb' },
    ]);
  });

  it('shows the workouts of that day only', async () => {
    const { claude, phone } = await setUp('ana');
    await phone.sync([
      workout('today', TODAY, { log: { workout_name: 'Legs' } }),
      workout('before', '2026-01-14'),
    ]);

    const { workouts } = await claude.call('get_day');

    expect(workouts.map(({ name }: any) => name)).toEqual(['Legs']);
  });
});

describe('get_summary', () => {
  it('covers the 7 days ending yesterday', async () => {
    const { claude, phone } = await setUp('ana');
    await phone.sync([
      loggedOn('2026-01-07', 5000),
      loggedOn('2026-01-08', 1000),
      loggedOn('2026-01-14', 2000),
      loggedOn(TODAY, 5000),
    ]);

    const summary = await claude.call('get_summary');

    expect(summary).toMatchObject({ first_day: '2026-01-08', last_day: '2026-01-14' });
    expect(summary.includes_unfinished_today).toBeUndefined();
    expect(summary.food).toMatchObject({
      days_logged: 2,
      average_per_day: { calories_kcal: 1500, protein_g: 3, net_carbs_g: 27 },
      days: [
        { day: '2026-01-08', calories_kcal: 1000, protein_g: 3 },
        { day: '2026-01-14', calories_kcal: 2000, protein_g: 3 },
      ],
    });
  });

  it('says when today is part of the range', async () => {
    const { claude } = await setUp('ana');

    const summary = await claude.call('get_summary', { last_day: TODAY, days: 2 });

    expect(summary).toMatchObject({
      first_day: '2026-01-14',
      includes_unfinished_today: true,
    });
    expect(summary.food.days_logged).toBe(0);
    expect(summary.food.average_per_day).toBeUndefined();
  });

  it.each([
    ['counts fasted days in the average', { enable_fasted_day: 'true' }, 1000, 1],
    [
      'ignores fasted days when the setting is off',
      { enable_fasted_day: 'false' },
      1500,
      undefined,
    ],
  ])('%s', async (_, values, calories, fastingDays) => {
    const { claude, phone } = await setUp('ana');
    await phone.sync([
      settings(values),
      loggedOn('2026-01-09', 1000),
      loggedOn('2026-01-10', 2000),
      bodyMonth('2026-01', {
        fasted: [
          row('fast', { date: midnight('2026-01-11'), timezone: '+01:00' }),
          row('fast-logged', { date: midnight('2026-01-10'), timezone: '+01:00' }),
          row('fast-outside', { date: midnight('2026-01-02'), timezone: '+01:00' }),
        ],
      }),
    ]);

    const { food } = await claude.call('get_summary');

    expect(food.average_per_day.calories_kcal).toBe(calories);
    expect(food.fasting_days).toBe(fastingDays);
    expect(food.days_logged).toBe(2);
  });

  it.each([
    ['metric', 'kg', [80, 79, 78], 79, -2],
    ['imperial', 'lb', [176.37, 174.17, 171.96], 174.17, -4.41],
  ])('gives weights in %s units', async (system, unit, weights, average, change) => {
    const { claude, phone } = await setUp('ana');
    await phone.sync([
      settings({ unit_system: system }),
      bodyMonth('2026-01', {
        weighIns: [
          weighIn('c', '2026-01-14', 78),
          weighIn('a', '2026-01-08', 80),
          weighIn('b', '2026-01-10', 79),
          weighIn('outside', '2026-01-07', 90),
        ],
      }),
    ]);

    const summary = await claude.call('get_summary');

    expect(summary.weight_unit).toBe(unit);
    expect(summary.body_weight).toEqual({
      weigh_ins: [
        { day: '2026-01-08', weight: weights[0] },
        { day: '2026-01-10', weight: weights[1] },
        { day: '2026-01-14', weight: weights[2] },
      ],
      average,
      change,
    });
  });

  it('counts the training done and its volume', async () => {
    const { claude, phone } = await setUp('ana');
    await phone.sync([
      workout('first', '2026-01-09', {
        log: { total_volume: 1500 },
        exercises: [{ exerciseId: 'fx-Barbell_Squat', sets: [{}] }],
      }),
      workout('second', '2026-01-12', { log: { total_volume: 2500 } }),
      workout('outside', '2026-01-07'),
    ]);

    const { training } = await claude.call('get_summary');

    expect(training).toMatchObject({ workouts: 2, volume: 4000 });
    expect(training.sessions).toEqual([
      { day: '2026-01-12', name: 'Upper body', minutes: 65, volume: 2500, exercises: [] },
      {
        day: '2026-01-09',
        name: 'Upper body',
        minutes: 65,
        volume: 1500,
        exercises: ['Barbell Squat'],
      },
    ]);
  });

  it('reads a range over a month and year boundary', async () => {
    const { claude, phone } = await setUp('ana');
    await phone.sync([
      loggedOn('2025-12-30', 1000),
      loggedOn('2026-01-02', 3000),
      bodyMonth('2025-12', { weighIns: [weighIn('december', '2025-12-29', 82)] }),
      bodyMonth('2026-01', { weighIns: [weighIn('january', '2026-01-02', 80)] }),
    ]);

    const summary = await claude.call('get_summary', { last_day: '2026-01-02', days: 5 });

    expect(summary.first_day).toBe('2025-12-29');
    expect(summary.food.average_per_day.calories_kcal).toBe(2000);
    expect(summary.body_weight.change).toBe(-2);
  });

  it('judges the targets on the last day of the range', async () => {
    const { claude, phone } = await setUp('ana');
    await phone.sync([goals([goal()], [period()])]);

    expect((await claude.call('get_summary')).food.targets.calories_kcal).toBe(2500);
    expect(
      (await claude.call('get_summary', { last_day: '2026-01-11' })).food.targets.calories_kcal
    ).toBe(2200);
  });
});

describe('deleted rows', () => {
  it('are never counted', async () => {
    const { claude, phone } = await setUp('ana');
    const deleted_at = midnight('2026-01-14');
    await phone.sync([
      diary('2026-01-14', diaryLog('soft', { deleted_at }), {
        id: 'tombstone',
        updated_at: deleted_at,
        gone: 'deleted',
      }),
      goals([goal({ deleted_at })]),
      bodyMonth('2026-01', {
        weighIns: [weighIn('soft-weight', '2026-01-14', 80, { deleted_at })],
      }),
      workout('soft-workout', '2026-01-14', { log: { deleted_at } }),
    ]);

    const day = await claude.call('get_day', { day: '2026-01-14' });
    const summary = await claude.call('get_summary');
    const { workouts } = await claude.call('get_workouts');

    expect(day.food.entries).toEqual([]);
    expect(day.food.totals.calories_kcal).toBe(0);
    expect(day.food.targets).toBeUndefined();
    expect(day.weigh_ins).toEqual([]);
    expect(day.workouts).toEqual([]);
    expect(summary.food.days_logged).toBe(0);
    expect(summary.body_weight.weigh_ins).toEqual([]);
    expect(summary.training.workouts).toBe(0);
    expect(workouts).toEqual([]);
  });
});

describe('scopes', () => {
  it('offers food tools only for the food scope and hides the rest', async () => {
    const { claude, phone } = await setUp('ana', { scopes: ['food'] });
    await phone.sync([
      bodyMonth('2026-01', { weighIns: [weighIn('today', TODAY, 80)] }),
      workout('today', TODAY),
    ]);
    await claude.call('log_food', lunch([oats]));

    const day = await claude.call('get_day');
    const summary = await claude.call('get_summary', { last_day: TODAY });

    expect(await claude.toolNames()).toEqual([
      'delete_entry',
      'find_food',
      'get_day',
      'get_summary',
      'log_food',
      'update_entry',
    ]);
    expect(day.food.entries).toHaveLength(1);
    expect(day.weigh_ins).toBeUndefined();
    expect(day.workouts).toBeUndefined();
    expect(summary.body_weight).toBeUndefined();
    expect(summary.training).toBeUndefined();
    await claude.refusal('delete_entry', { entry_id: 'weight:2026-01:today' });
    await claude.refusal('update_entry', {
      entry_id: 'weight:2026-01:today',
      weight: 70,
      unit: 'kg',
    });
  });

  it('gives no food figures to the body scope and refuses food entries', async () => {
    const { claude, phone } = await setUp('ana', { scopes: ['body'] });
    await phone.sync([loggedOn(TODAY, 1000), goals([goal()])]);

    const day = await claude.call('get_day');
    const summary = await claude.call('get_summary', { last_day: TODAY });

    expect(await claude.toolNames()).toEqual([
      'delete_entry',
      'get_day',
      'get_summary',
      'log_weight',
      'update_entry',
    ]);
    expect(day.food).toBeUndefined();
    expect(day.workouts).toBeUndefined();
    expect(summary.food).toBeUndefined();
    expect(summary.training).toBeUndefined();
    await claude.refusal('delete_entry', { entry_id: `food:${TODAY}:log-${TODAY}` });
  });

  it('gives only reading tools and no food or weight to the workouts scope', async () => {
    const { claude, phone } = await setUp('ana', { scopes: ['workouts'] });
    await phone.sync([
      loggedOn(TODAY, 1000),
      bodyMonth('2026-01', { weighIns: [weighIn('today', TODAY, 80)] }),
    ]);

    const day = await claude.call('get_day');
    const summary = await claude.call('get_summary', { last_day: TODAY });

    expect(await claude.toolNames()).toEqual(['get_day', 'get_summary', 'get_workouts']);
    expect(day.food).toBeUndefined();
    expect(day.weigh_ins).toBeUndefined();
    expect(summary.food).toBeUndefined();
    expect(summary.body_weight).toBeUndefined();
  });
});
