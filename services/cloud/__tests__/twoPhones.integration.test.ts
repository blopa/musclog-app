import { UNITS_SETTING_TYPE } from '@/constants/settings';
import { TABLE_RULES } from '@/utils/cloud/syncedTables';

import { type CloudServer, newPhone, type Phone, startCloud } from './twoPhones';

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
const NOON = Date.UTC(2026, 5, 15, 10);

describe('two phones on one account', () => {
  let server: CloudServer;
  let first: Phone;
  let second: Phone;

  beforeEach(async () => {
    server = startCloud();
    first = await newPhone();
    second = await newPhone();
    await first.join(server);
    await second.join(server);
  });

  afterEach(() => {
    first.close();
    second.close();
  });

  const syncBoth = async () => {
    await first.sync();
    await second.sync();
    await first.sync();
  };

  const logFood = (phone: Phone, over: Record<string, unknown> = {}) =>
    phone.insert('nutrition_logs', {
      food_id: 'food-1',
      type: 'lunch',
      amount: 150,
      logged_food_name: 'Rice',
      logged_calories: 130,
      logged_protein: 2.7,
      logged_carbs: 28.6,
      logged_fat: 0.3,
      logged_fiber: 0.4,
      date: NOON,
      timezone: '+02:00',
      ...over,
    });

  const sentText = (...phones: Phone[]) =>
    JSON.stringify(phones.flatMap(({ requests }) => requests.map(({ documents }) => documents)));

  const agree = async (table: string) => {
    const [a, b] = await Promise.all([first.live(table), second.live(table)]);
    const comparable = (rows: Record<string, unknown>[]) =>
      rows
        .map(({ external_id, ...row }) => row)
        .sort((x, y) => String(x.id).localeCompare(String(y.id)));
    expect(comparable(b)).toEqual(comparable(a));
    return a;
  };

  describe('the diary', () => {
    it('brings an entry to the other phone', async () => {
      const id = await logFood(first);
      await syncBoth();

      expect(await second.rows('nutrition_logs')).toEqual([
        expect.objectContaining({
          id,
          logged_food_name: 'Rice',
          logged_calories: 130,
          amount: 150,
          date: NOON,
        }),
      ]);
    });

    it('sends nothing more once both phones are up to date', async () => {
      await logFood(first);
      await syncBoth();
      const before = first.requests.length + second.requests.length;
      await first.sync();
      await second.sync();

      expect(first.requests.length + second.requests.length).toBe(before + 2);
      expect(second.requests.flatMap(({ documents }) => documents)).toEqual([]);
    });

    it('keeps what both phones added to one day while offline', async () => {
      await logFood(first, { logged_food_name: 'Rice' });
      await logFood(second, { logged_food_name: 'Beans' });
      await syncBoth();

      const rows = await agree('nutrition_logs');
      expect(rows.map(({ logged_food_name }) => logged_food_name).sort()).toEqual([
        'Beans',
        'Rice',
      ]);
    });

    it('lets the newest edit of one entry win on both phones', async () => {
      const id = await logFood(first);
      await syncBoth();
      await first.change('nutrition_logs', id, { amount: 200, updated_at: Date.now() + 1000 });
      await second.change('nutrition_logs', id, { amount: 300, updated_at: Date.now() + 2000 });
      await syncBoth();

      expect(await agree('nutrition_logs')).toEqual([expect.objectContaining({ amount: 300 })]);
    });

    it('removes a deleted entry everywhere, also when the other phone edited it earlier', async () => {
      const id = await logFood(first);
      await syncBoth();
      await second.change('nutrition_logs', id, { amount: 300, updated_at: Date.now() + 1000 });
      const at = Date.now() + 2000;
      await first.change('nutrition_logs', id, { deleted_at: at, updated_at: at });
      await syncBoth();

      expect(await agree('nutrition_logs')).toEqual([]);
    });

    it('brings a deleted entry back when it was edited later on the other phone', async () => {
      const id = await logFood(first);
      await syncBoth();
      const at = Date.now() + 1000;
      await first.change('nutrition_logs', id, { deleted_at: at, updated_at: at });
      await second.change('nutrition_logs', id, { amount: 300, updated_at: Date.now() + 2000 });
      await syncBoth();

      expect(await agree('nutrition_logs')).toEqual([expect.objectContaining({ id, amount: 300 })]);
    });

    it('does not send an entry that was deleted before it was ever sent', async () => {
      await logFood(first, { deleted_at: NOON });
      await syncBoth();

      expect(first.requests.flatMap(({ documents }) => documents)).toEqual([]);
    });
  });

  describe('an entry moved to another day', () => {
    const newcomer = async () => {
      const third = await newPhone();
      await third.join(server);
      await third.sync();
      const rows = await third.live('nutrition_logs');
      const days = third.responses
        .flatMap(({ documents }) => documents)
        .filter((document) => document.rows.nutrition_logs?.some(({ gone }) => !gone))
        .map(({ key }) => key);
      third.close();
      return { rows, days };
    };

    it('leaves the day it came from', async () => {
      const id = await logFood(first);
      await syncBoth();
      await first.change('nutrition_logs', id, { date: NOON + DAY, updated_at: Date.now() + 1000 });
      await syncBoth();

      expect(await agree('nutrition_logs')).toEqual([
        expect.objectContaining({ id, date: NOON + DAY }),
      ]);
      expect(await newcomer()).toEqual({
        rows: [expect.objectContaining({ id, date: NOON + DAY })],
        days: ['2026-06-16'],
      });
      expect(sentText(first)).toContain('"gone":"moved"');
    });

    it('stays in one place when the other phone edited it later without moving it', async () => {
      const id = await logFood(first);
      await syncBoth();
      await first.change('nutrition_logs', id, { date: NOON + DAY, updated_at: Date.now() + 1000 });
      await second.change('nutrition_logs', id, { amount: 500, updated_at: Date.now() + 2000 });
      await syncBoth();
      await syncBoth();

      const [row, ...others] = await agree('nutrition_logs');
      expect(others).toEqual([]);
      expect(row).toEqual(expect.objectContaining({ amount: 500, date: NOON }));
      expect(await newcomer()).toEqual({
        rows: [expect.objectContaining({ id, amount: 500 })],
        days: ['2026-06-15'],
      });
    });

    it('is gone everywhere when it was moved here and deleted there', async () => {
      const id = await logFood(first);
      await syncBoth();
      await first.change('nutrition_logs', id, { date: NOON + DAY, updated_at: Date.now() + 1000 });
      const at = Date.now() + 2000;
      await second.change('nutrition_logs', id, { deleted_at: at, updated_at: at });
      await syncBoth();
      await syncBoth();

      expect(await agree('nutrition_logs')).toEqual([]);
      expect(await newcomer()).toEqual({ rows: [], days: [] });
    });
  });

  describe('foods that everybody has', () => {
    const builtIn = (phone: Phone, id: string, over: Record<string, unknown> = {}) =>
      phone.insert('foods', {
        id,
        name: 'Egg',
        source: 'foundation',
        external_id: '748967',
        calories: 148,
        protein: 12.4,
        carbs: 1,
        fat: 10,
        fiber: 0,
        ...over,
      });

    it('points to the other phone’s own copy of a built-in food', async () => {
      await builtIn(first, 'egg-on-first');
      await builtIn(second, 'egg-on-second');
      const id = await logFood(first, { food_id: 'egg-on-first' });
      await syncBoth();

      expect(await second.rows('nutrition_logs', id)).toEqual([
        expect.objectContaining({ food_id: 'egg-on-second' }),
      ]);
      expect(await second.rows('foods')).toHaveLength(1);
      expect(sentText(first)).not.toContain('egg-on-first');
    });

    it('does not upload built-in foods nobody used', async () => {
      await builtIn(first, 'egg-on-first');
      await syncBoth();

      expect(first.requests.flatMap(({ documents }) => documents)).toEqual([]);
    });

    it('keeps each phone’s own wording of an untouched built-in food', async () => {
      await builtIn(first, 'egg-on-first', { name: 'Egg' });
      await builtIn(second, 'egg-on-second', { name: 'Ei' });
      await logFood(first, { food_id: 'egg-on-first' });
      await syncBoth();

      expect(await second.rows('foods')).toEqual([expect.objectContaining({ name: 'Ei' })]);
      expect(await first.rows('foods')).toEqual([expect.objectContaining({ name: 'Egg' })]);
    });

    it('brings a favourite to the other phone, even one installed later', async () => {
      await builtIn(first, 'egg-on-first', { is_favorite: true, updated_at: Date.now() - DAY });
      await builtIn(second, 'egg-on-second');
      await syncBoth();

      expect(await second.rows('foods')).toEqual([
        expect.objectContaining({ id: 'egg-on-second', is_favorite: true }),
      ]);
    });

    it('keeps an earlier favourite when the other phone uploads its untouched copy first', async () => {
      await builtIn(first, 'egg-on-first');
      await logFood(first, { food_id: 'egg-on-first' });
      await builtIn(second, 'egg-on-second', { is_favorite: true, updated_at: Date.now() - DAY });
      await syncBoth();

      expect(await first.rows('foods')).toEqual([expect.objectContaining({ is_favorite: true })]);
      expect(await second.rows('foods')).toEqual([expect.objectContaining({ is_favorite: true })]);
    });

    it('recognizes a product both phones scanned', async () => {
      const product = { name: 'Paste', source: 'openfood', external_id: '3017620425035' };
      const macros = { calories: 539, protein: 6.3, carbs: 57.5, fat: 30.9, fiber: 0 };
      await first.insert('foods', { id: 'scan-1', ...product, ...macros });
      await second.insert('foods', { id: 'scan-2', ...product, ...macros });
      await logFood(first, { food_id: 'scan-1' });
      await logFood(second, { food_id: 'scan-2' });
      await syncBoth();

      expect((await first.live('nutrition_logs')).map(({ food_id }) => food_id)).toEqual([
        'scan-1',
        'scan-1',
      ]);
      expect((await second.live('nutrition_logs')).map(({ food_id }) => food_id)).toEqual([
        'scan-2',
        'scan-2',
      ]);
      expect(await second.live('foods')).toHaveLength(1);
      expect(server.db.rows('SELECT * FROM shared_foods')).toHaveLength(1);
    });

    it('sends how many grams a portion was', async () => {
      const portion = await first.insert('food_portions', {
        name: 'Cup',
        gram_weight: 180,
        source: 'custom',
      });
      await logFood(first, { portion_id: portion, amount: 2 });
      await first.sync();

      expect(sentText(first)).toContain('"eaten_grams":360');
    });
  });

  describe('workouts', () => {
    const workout = async (phone: Phone, over: Record<string, unknown> = {}) => {
      const log = await phone.insert('workout_logs', {
        workout_name: 'Push',
        started_at: NOON,
        completed_at: NOON + HOUR,
        ...over,
      });
      const exercise = await phone.insert('workout_log_exercises', {
        workout_log_id: log,
        exercise_id: 'fx-Bench_Press',
        order: 1,
      });

      for (const reps of [8, 8, 7]) {
        await phone.insert('workout_log_sets', {
          log_exercise_id: exercise,
          reps,
          weight: 80,
          set_order: reps,
        });
      }

      return log;
    };

    it('arrives complete, in one document', async () => {
      await workout(first);
      await syncBoth();

      expect(await agree('workout_logs')).toHaveLength(1);
      expect(await agree('workout_log_exercises')).toHaveLength(1);
      expect(await agree('workout_log_sets')).toHaveLength(3);
      expect(first.requests.flatMap(({ documents }) => documents)).toHaveLength(1);
    });

    it('waits until it is finished', async () => {
      const id = await workout(first, { completed_at: null });
      await syncBoth();
      expect(first.requests.flatMap(({ documents }) => documents)).toEqual([]);

      await first.change('workout_logs', id, { completed_at: NOON + HOUR });
      await syncBoth();
      expect(await agree('workout_log_sets')).toHaveLength(3);
    });

    it('sends every workout of a long history once', async () => {
      for (let day = 0; day < 20; day += 1) {
        await workout(first, {
          started_at: NOON - day * DAY,
          completed_at: NOON - day * DAY + HOUR,
        });
      }

      await syncBoth();

      expect(await agree('workout_logs')).toHaveLength(20);
      expect(await agree('workout_log_sets')).toHaveLength(60);
      expect(first.requests.flatMap(({ documents }) => documents)).toHaveLength(20);
    });
  });

  describe('what never leaves the phone', () => {
    it('keeps cycle data, keys, pictures and phone settings here', async () => {
      const secret = 'must-not-leave';
      await first.insert('menstrual_cycles', { config: secret, is_active: true });
      await first.insert('cycle_day_logs', { payload: secret });
      await first.insert('cycle_periods', { payload: secret });
      await first.insert('cycle_contexts', { payload: secret });
      const flow = await first.insert('user_metrics', {
        type: 'period_flow',
        value: 987654,
        unit: '',
        date: NOON,
      });
      await first.insert('user_metrics_notes', { user_metric_id: flow, note: secret });
      await first.insert('settings', { type: 'google_gemini_api_key', value: secret });
      await first.insert('settings', { type: 'cycle_show_fertility', value: secret });
      await first.insert('settings', { type: 'app_lock_mode', value: secret });
      await first.insert('chat_messages', {
        sender: 'user',
        message: 'What is this?',
        message_type: 'text',
        context: 'nutrition',
        payload_json: JSON.stringify({ type: 'image', image: secret }),
      });
      await first.insert('chat_messages', {
        sender: 'coach',
        message: 'A meal',
        message_type: 'text',
        context: 'nutrition',
        payload_json: JSON.stringify({ type: 'trackMeal', meals: [], mealImageUri: secret }),
      });
      await first.insert('settings', {
        type: 'coach_custom_persona',
        value: JSON.stringify({ name: 'Bo', voice: 'calm', avatar: `data:image/png,${secret}` }),
      });
      await first.insert('foods', {
        name: 'Soup',
        calories: 1,
        protein: 1,
        carbs: 1,
        fat: 1,
        fiber: 1,
        image_url: `file:///${secret}.jpg`,
      });
      await first.insert('ble_devices', { name: secret });
      await first.sync();

      const sent = sentText(first);
      expect(sent).not.toContain(secret);
      expect(sent).not.toContain('987654');
      expect(sent).toContain('What is this?');
      expect(sent).toContain('Bo');
      expect(sent).toContain('Soup');
    });

    it('keeps its own pictures when the other phone changes the rest', async () => {
      const id = await first.insert('foods', {
        name: 'Soup',
        calories: 1,
        protein: 1,
        carbs: 1,
        fat: 1,
        fiber: 1,
        image_url: 'file:///soup.jpg',
      });
      await syncBoth();
      await second.change('foods', id, { name: 'Tomato soup', updated_at: Date.now() + 1000 });
      await second.sync();
      await first.sync();

      expect(await first.rows('foods')).toEqual([
        expect.objectContaining({ name: 'Tomato soup', image_url: 'file:///soup.jpg' }),
      ]);
    });
  });

  describe('things there is only one of', () => {
    const setting = (phone: Phone, type: string, value: string, updated_at = Date.now()) =>
      phone.insert('settings', { type, value, updated_at });
    const valueOf = async (phone: Phone, type: string) =>
      (await phone.live('settings')).filter((row) => row.type === type).map(({ value }) => value);

    it('takes the account’s settings when a phone joins, and the newest after that', async () => {
      await setting(first, UNITS_SETTING_TYPE, 'imperial', Date.now() - 300 * DAY);
      await first.sync();
      await setting(second, UNITS_SETTING_TYPE, 'metric');
      await second.sync();
      expect(await valueOf(second, UNITS_SETTING_TYPE)).toEqual(['imperial']);

      const [row] = await second.rows('settings');
      await second.change('settings', String(row.id), { value: 'metric' });
      await syncBoth();
      expect(await valueOf(first, UNITS_SETTING_TYPE)).toEqual(['metric']);
    });

    it('keeps one open nutrition goal, the account’s when a phone joins', async () => {
      const goal = {
        total_calories: 2500,
        protein: 1,
        carbs: 1,
        fats: 1,
        fiber: 1,
        eating_phase: 'maintain',
        target_weight: 80,
        is_dynamic: false,
      };
      const old = await first.insert('nutrition_goals', { ...goal, created_at: NOON - 100 * DAY });
      await first.sync();
      await second.insert('nutrition_goals', { ...goal, total_calories: 2000 });
      await syncBoth();

      for (const phone of [first, second]) {
        const open = (await phone.live('nutrition_goals')).filter(
          ({ effective_until }) => effective_until == null
        );
        expect(open.map(({ id }) => id)).toEqual([old]);
      }
    });

    it('keeps one weigh-in when both phones imported it', async () => {
      const weighIn = { type: 'weight', value: 80.4, unit: 'kg', timezone: '+02:00' };
      await first.insert('user_metrics', { ...weighIn, date: NOON, external_id: 'a' });
      await second.insert('user_metrics', { ...weighIn, date: NOON + 30_000, external_id: 'b' });
      await syncBoth();
      await syncBoth();

      expect(await agree('user_metrics')).toHaveLength(1);
    });

    it('keeps the higher step count of a day', async () => {
      const steps = { type: 'daily_steps', unit: 'count', date: NOON, timezone: '+02:00' };
      await first.insert('user_metrics', { ...steps, value: 8000 });
      await second.insert('user_metrics', { ...steps, value: 200, updated_at: Date.now() + 1000 });
      await syncBoth();
      await syncBoth();

      expect(await agree('user_metrics')).toEqual([expect.objectContaining({ value: 8000 })]);
    });

    it('keeps one remembered food per name', async () => {
      await first.insert('food_aliases', { alias: 'eggs', food_id: 'a' });
      await second.insert('food_aliases', {
        alias: 'eggs',
        food_id: 'b',
        updated_at: Date.now() + 1000,
      });
      await syncBoth();
      await syncBoth();

      expect(await agree('food_aliases')).toEqual([expect.objectContaining({ food_id: 'b' })]);
    });
  });

  it('removes a record that was destroyed instead of marked as deleted', async () => {
    const id = await first.insert('meal_prep_records', {
      kind: 'shopping_item',
      payload: JSON.stringify({ name: 'Milk' }),
    });
    await syncBoth();
    expect(await second.rows('meal_prep_records')).toHaveLength(1);

    const { database } = first.modules;
    const record = await database.get('meal_prep_records').find(id);
    await database.write(() => record.destroyPermanently());
    await syncBoth();

    expect(await second.rows('meal_prep_records')).toEqual([]);
    expect(await first.rows('meal_prep_records')).toEqual([]);
  });

  it('settles down when one phone’s clock is a day ahead', async () => {
    const id = await logFood(first, { updated_at: Date.now() + DAY });
    await syncBoth();
    await syncBoth();
    const before = first.requests.length + second.requests.length;
    await syncBoth();

    expect(await agree('nutrition_logs')).toEqual([expect.objectContaining({ id })]);
    expect(first.requests.length + second.requests.length).toBe(before + 3);
  });

  it('repeats a push whose answer never arrived without adding anything', async () => {
    await logFood(first);
    first.loseNextAnswer();
    await expect(first.sync()).rejects.toThrow('lost');
    await syncBoth();

    expect(await agree('nutrition_logs')).toHaveLength(1);
  });

  describe('reading everything again', () => {
    const reread = async (phone: Phone) => {
      phone.position = { ...phone.position, since: 0, isRereading: true };
      phone.requests.length = 0;
      await phone.sync();
    };

    it('fills in what an older version of the app did not know', async () => {
      const id = await first.insert('foods', { name: 'Milk', calories: 47, grams_per_ml: 1.03 });
      const skipped = await first.insert('gyms', { name: 'Home' });
      await syncBoth();

      const { quiet } = second.modules;
      const [stored] = await quiet.readRows('foods');
      await quiet.putRows('foods', [{ id, _status: 'synced', grams_per_ml: null } as never]);
      await quiet.removeRows('gyms', [skipped]);
      await quiet.removeRows('cloud_rows', [`gyms/${skipped}`]);
      expect(stored.grams_per_ml).toBe(1.03);
      expect((await second.live('foods'))[0].grams_per_ml).toBeNull();
      await reread(second);

      expect(await agree('foods')).toEqual([expect.objectContaining({ id, grams_per_ml: 1.03 })]);
      expect(await agree('gyms')).toEqual([expect.objectContaining({ id: skipped })]);
    });

    it('reads first, so an unsent edit cannot be mixed up with what it missed', async () => {
      await logFood(first);
      await syncBoth();
      await logFood(second, { logged_food_name: 'Beans' });
      await reread(second);

      expect(second.requests[0]).toMatchObject({ since: 0, documents: [] });
      expect(second.position.isRereading).toBe(false);
      await first.sync();
      expect(await agree('nutrition_logs')).toHaveLength(2);
    });

    it('brings the server up to date again after an older copy of its database came back', async () => {
      const kept = await logFood(first);
      const deleted = await logFood(first, { logged_food_name: 'Beans' });
      await syncBoth();
      server.db.rows('CREATE TABLE backup AS SELECT * FROM documents');

      await first.change('nutrition_logs', kept, { amount: 200, updated_at: Date.now() + 1000 });
      await first.change('nutrition_logs', deleted, {
        deleted_at: Date.now() + 1000,
        updated_at: Date.now() + 1000,
      });
      const later = await logFood(second, { logged_food_name: 'Soup', date: NOON + DAY });
      await syncBoth();
      await second.sync();

      server.db.rows('DELETE FROM documents');
      server.db.rows('INSERT INTO documents SELECT * FROM backup');
      server.cloud.env.SYNC_EPOCH = '2';
      await syncBoth();
      await second.sync();

      const names = (await agree('nutrition_logs')).map(({ id, amount }) => [id, amount]);
      expect(names).toEqual(
        expect.arrayContaining([
          [kept, 200],
          [later, 150],
        ])
      );
      expect(names).toHaveLength(2);

      const third = await newPhone();
      await third.join(server);
      await third.sync();
      expect((await third.live('nutrition_logs')).map(({ id }) => id).sort()).toEqual(
        [kept, later].sort()
      );
      third.close();
    });
  });

  describe('every synced table', () => {
    const tables = Object.entries(TABLE_RULES)
      .filter(([, rule]) => 'syncs' in rule)
      .map(([name]) => name);
    const PARENTS: Record<string, [string, string]> = {
      workout_template_sets: ['workout_template_exercises', 'template_exercise_id'],
      workout_log_sets: ['workout_log_exercises', 'log_exercise_id'],
      user_metrics_notes: ['user_metrics', 'user_metric_id'],
      exercise_muscles: ['exercises', 'exercise_id'],
    };
    const SPECIAL: Record<string, Record<string, unknown>> = {
      settings: { type: UNITS_SETTING_TYPE },
      user_metrics: { type: 'mood' },
      scale_readings: { status: 'saved', payload: '{"a":1}' },
      meal_prep_records: { payload: '{"a":1}' },
      users: { sync_id: 'person' },
      foods: { external_id: null },
      nutrition_logs: { snapshot_basis: null },
    };

    const sample = (phone: Phone, table: string) =>
      Object.fromEntries(
        phone.modules.schema.tables[table].columnArray
          .filter(({ name }) => !['created_at', 'updated_at', 'deleted_at'].includes(name))
          .map(({ name, type }) => [
            name,
            name === 'timezone'
              ? '+02:00'
              : name.endsWith('_id') && name !== 'external_id'
                ? null
                : type === 'number'
                  ? NOON + name.length
                  : type === 'boolean'
                    ? true
                    : name === 'image_url'
                      ? 'https://example.com/a.webp'
                      : `${name}-value`,
          ])
      );

    const HOLDERS: Record<string, Record<string, string>> = {
      workout_log_exercises: { workout_log_id: 'w' },
      workout_template_exercises: { template_id: 't' },
      schedules: { template_id: 't' },
      workout_plan_templates: { plan_id: 'p' },
      meal_foods: { meal_id: 'm' },
      meal_food_portions: { meal_id: 'm' },
      meal_subrecipes: { meal_id: 'm' },
    };
    const add = (phone: Phone, table: string, over: Record<string, unknown> = {}) =>
      phone.insert(table, {
        ...sample(phone, table),
        ...SPECIAL[table],
        ...HOLDERS[table],
        ...over,
      });

    it.each(tables)('brings %s to the other phone', async (table) => {
      const parent = PARENTS[table];
      await add(first, table, parent && { [parent[1]]: await add(first, parent[0]) });
      await asCurrentUser(first, table);
      await asCurrentUser(second, table);
      await first.sync();
      await second.sync();

      const phoneOnly: readonly string[] =
        (TABLE_RULES as Record<string, { syncs: { phoneOnly?: readonly string[] } }>)[table].syncs
          .phoneOnly ?? [];
      const comparable = (row: Record<string, unknown>) =>
        Object.fromEntries(
          Object.entries(row).filter(
            ([name]) => !phoneOnly.includes(name) && !(table === 'settings' && name === 'id')
          )
        );
      const [mine] = (await first.live(table)).map(comparable);
      const theirs = (await second.live(table)).map(comparable);

      expect(mine).toBeDefined();
      expect(theirs).toEqual([table === 'users' ? { ...mine, id: theirs[0]?.id } : mine]);
    });

    async function asCurrentUser(phone: Phone, table: string) {
      if (table !== 'users') {
        return;
      }

      const [user] = await phone.live('users');
      const id = user?.id ?? (await add(phone, 'users', { full_name: 'B' }));
      phone.modules.users.UserService.getCurrentUser = (async () => ({ id })) as never;
    }
  });
});
