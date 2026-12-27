import { formatTodayFood } from '@/utils/coachContext/formatTodayFood';
import type { FoodItem } from '@/utils/coachContext/types';

const DAY = new Date(2026, 11, 3, 12, 0, 0);

const TARGETS = { calories: 2200, protein: 160, carbs: 200, fat: 70, fiber: 30 };
const EATEN = { calories: 1200, protein: 90, carbs: 120, fat: 40, fiber: 10 };

const ITEMS: FoodItem[] = [
  { mealType: 'breakfast', name: 'Oats', calories: 350, protein: 12, carbs: 60, fat: 6 },
  { mealType: 'lunch', name: 'Chicken rice', calories: 620, protein: 45, carbs: 70, fat: 14 },
];

describe('formatTodayFood', () => {
  it('returns null when the snapshot has no nutrition (intuitive eating)', () => {
    expect(
      formatTodayFood({ day: DAY, nutrition: null, items: ITEMS, omittedItemCount: 0 })
    ).toBeNull();
  });

  it('returns null when the snapshot has no eaten totals', () => {
    const text = formatTodayFood({
      day: DAY,
      nutrition: { targets: TARGETS, eatenToday: null, loggedFoodToday: false },
      items: [],
      omittedItemCount: 0,
    });

    expect(text).toBeNull();
  });

  it('short form is the heading and the totals line only', () => {
    const text = formatTodayFood({
      day: DAY,
      nutrition: { targets: TARGETS, eatenToday: EATEN, loggedFoodToday: true },
      items: ITEMS,
      omittedItemCount: 0,
    });

    expect(text?.short).toBe(
      [
        'Food eaten on 2026-12-03 Thu, from the app (so far today; use only these numbers):',
        '- Nutrition today (eaten/target): calories 1200/2200 kcal, protein 90/160 g, carbs 120/200 g, fat 40/70 g, fiber 10/30 g.',
      ].join('\n')
    );
  });

  it('long form adds one line per item, oldest first, with net carbs', () => {
    const text = formatTodayFood({
      day: DAY,
      nutrition: { targets: TARGETS, eatenToday: EATEN, loggedFoodToday: true },
      items: ITEMS,
      omittedItemCount: 0,
    });

    expect(text?.long.split('\n')).toEqual([
      expect.stringContaining('Food eaten on 2026-12-03 Thu'),
      expect.stringContaining('Nutrition today'),
      '- breakfast: Oats, 350 kcal, protein 12 g, carbs 60 g net, fat 6 g.',
      '- lunch: Chicken rice, 620 kcal, protein 45 g, carbs 70 g net, fat 14 g.',
    ]);
  });

  it('says how many earlier entries are not listed', () => {
    const text = formatTodayFood({
      day: DAY,
      nutrition: { targets: TARGETS, eatenToday: EATEN, loggedFoodToday: true },
      items: ITEMS,
      omittedItemCount: 4,
    });

    expect(text?.long).toContain(
      '- 4 earlier entries are not listed; the totals above include them.'
    );
    expect(text?.short).not.toContain('not listed');
  });

  it('says nothing is logged and shows targets when no food is logged', () => {
    const text = formatTodayFood({
      day: DAY,
      nutrition: { targets: TARGETS, eatenToday: EATEN, loggedFoodToday: false },
      items: [],
      omittedItemCount: 0,
    });

    expect(text?.short).toContain('nothing logged yet. Targets: 2200 kcal');
    expect(text?.long).toContain('nothing logged yet.');
  });

  it('omits targets when the person has none', () => {
    const text = formatTodayFood({
      day: DAY,
      nutrition: { targets: null, eatenToday: EATEN, loggedFoodToday: true },
      items: [],
      omittedItemCount: 0,
    });

    expect(text?.short).toContain('1200 kcal eaten so far');
    expect(text?.short).not.toContain('/');
  });
});
