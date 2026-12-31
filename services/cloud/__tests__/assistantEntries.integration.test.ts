import { Body } from '@/services/cloud-worker/src/assistants/body';
import { Diary } from '@/services/cloud-worker/src/assistants/diary';
import { FoodShelf } from '@/services/cloud-worker/src/assistants/foods';
import { DocumentStore } from '@/services/cloud-worker/src/documentStore';

import { type CloudServer, newPhone, type Phone, startCloud } from './twoPhones';

const DAY = '2026-06-15';
const TIME_ZONE = 'Europe/Amsterdam';
const WALNUTS = {
  name: 'Walnuts',
  grams: 40,
  calories: 262,
  protein: 6.1,
  netCarbs: 2.8,
  fat: 26,
  fiber: 2.7,
};
const EGG_ID = 'foundation:578455';

describe('entries an assistant adds', () => {
  let server: CloudServer;
  let phone: Phone;
  let documents: DocumentStore;
  let diary: Diary;

  beforeEach(async () => {
    server = startCloud();
    phone = await newPhone();
    await phone.join(server);
    await phone.sync();
    const db = server.db as unknown as D1Database;
    const accountId = await db.prepare('SELECT id FROM accounts').first<string>('id');
    documents = new DocumentStore(db, 'a'.repeat(64), accountId as string);
    diary = new Diary(TIME_ZONE, documents, Date.now);
  });

  afterEach(() => phone.close());

  const estimate = (over: Partial<typeof WALNUTS> = {}) =>
    diary.log({ foods: [{ estimate: { ...WALNUTS, ...over } }], meal: 'snack', day: DAY });

  const entryOf = (entryId: string) => ({ day: DAY, id: entryId.split(':')[2] as string });

  it('count exactly like the same estimate logged in the app', async () => {
    const { NutritionService } = phone.modules.nutrition;
    await estimate();
    await phone.sync();
    const byApp = await NutritionService.logCustomMeal(
      {
        name: WALNUTS.name,
        calories: WALNUTS.calories,
        protein: WALNUTS.protein,
        carbs: WALNUTS.netCarbs,
        fat: WALNUTS.fat,
        fiber: WALNUTS.fiber,
      },
      new Date(2026, 5, 15),
      'snack',
      WALNUTS.grams
    );

    const logs = await phone.modules.database.get('nutrition_logs').query().fetch();
    const byAssistant = logs.find(({ id }) => id !== byApp.id) as typeof byApp;
    const [theirs, ours] = [await byAssistant.getNutrients(), await byApp.getNutrients()];

    expect(logs).toHaveLength(2);
    expect(theirs.calories).toBeCloseTo(WALNUTS.calories, 6);
    expect(theirs.carbs).toBeCloseTo(WALNUTS.netCarbs + WALNUTS.fiber, 6);

    for (const nutrient of ['calories', 'protein', 'carbs', 'fat', 'fiber'] as const) {
      expect(theirs[nutrient]).toBeCloseTo(ours[nutrient], 6);
    }
  });

  it('are the only rows marked as added by an assistant', async () => {
    await estimate();
    await phone.sync();

    expect(phone.applied).toHaveLength(2);
    expect(phone.applied).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          table: 'nutrition_logs',
          change: 'created',
          isFromAssistant: true,
        }),
        expect.objectContaining({ table: 'foods', change: 'created' }),
      ])
    );
  });

  it('use the phone’s own copy of a built-in food', async () => {
    await phone.insert('foods', {
      id: 'egg-here',
      name: 'Ei',
      source: 'foundation',
      external_id: '578455',
      calories: 148,
      protein: 12.4,
      carbs: 1,
      fat: 10,
      fiber: 0,
    });
    const known = await new FoodShelf(documents).take([EGG_ID]);
    const egg = known.get(EGG_ID);

    if (!egg) {
      throw new Error('no built-in egg');
    }

    await diary.log({ foods: [{ food: egg, amount: 100 }], meal: 'breakfast', day: DAY });
    await phone.sync();

    expect(await phone.live('nutrition_logs')).toEqual([
      expect.objectContaining({ food_id: 'egg-here', amount: 100, type: 'breakfast' }),
    ]);
    expect(await phone.live('foods')).toEqual([expect.objectContaining({ name: 'Ei' })]);
  });

  it('can be corrected and deleted by it, also after the phone changed them', async () => {
    const { entries } = await estimate();
    const [entry] = entries;
    const place = entryOf(entry?.entryId ?? '');
    await phone.sync();
    await phone.change('nutrition_logs', place.id, { type: 'dinner' });
    await phone.sync();

    await diary.change(place, { grams: 20 });
    await phone.sync();
    const corrected = await phone.live('nutrition_logs');
    await diary.delete(place);
    await phone.sync();

    expect(corrected).toEqual([expect.objectContaining({ type: 'dinner', amount: 20 })]);
    expect(await phone.live('nutrition_logs')).toEqual([]);
  });

  it('move to another day without leaving a copy behind', async () => {
    const { entries } = await estimate();
    const place = entryOf(entries[0]?.entryId ?? '');
    await phone.sync();

    await diary.change(place, { day: '2026-06-14' });
    await phone.sync();

    const [moved, ...others] = await phone.live('nutrition_logs');
    expect(others).toEqual([]);
    expect(moved?.id).toBe(place.id);
    expect(new Date(Number(moved?.date)).toISOString().slice(0, 10)).toBe('2026-06-14');
  });

  it('see what the phone logged, with the same net carbs', async () => {
    await phone.insert('nutrition_logs', {
      food_id: 'food-1',
      type: 'lunch',
      amount: 150,
      logged_food_name: 'Oats',
      logged_calories: 380,
      logged_protein: 13,
      logged_carbs: 70,
      logged_fat: 7,
      logged_fiber: 10,
      date: Date.UTC(2026, 5, 15, 10),
      timezone: '+02:00',
    });
    await phone.sync();
    const [day] = await documents.read([{ kind: 'diary_day', key: DAY }]);

    const { describeDay } = jest.requireActual('../../cloud-worker/src/assistants/diary');

    expect(describeDay(DAY, day).totals).toEqual({
      calories: 570,
      protein: 19.5,
      netCarbs: 90,
      fat: 10.5,
      fiber: 15,
    });
  });

  it('reach the phone as weigh-ins on the right day', async () => {
    await new Body(TIME_ZONE, documents, Date.now).logWeight(81.4, DAY);
    await phone.sync();

    expect(await phone.live('user_metrics')).toEqual([
      expect.objectContaining({ type: 'weight', value: 81.4, unit: 'kg' }),
    ]);
    expect(phone.applied).toEqual([
      expect.objectContaining({ table: 'user_metrics', isFromAssistant: true }),
    ]);
  });
});
