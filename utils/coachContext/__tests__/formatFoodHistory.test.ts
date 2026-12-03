import { type FoodHistoryInput, formatFoodHistory } from '@/utils/coachContext/formatFoodHistory';

const FROM = new Date(2026, 11, 1, 12, 0, 0);
const TO = new Date(2026, 11, 3, 12, 0, 0);

const BASE: FoodHistoryInput = {
  scope: 'range',
  from: FROM,
  to: TO,
  days: [
    { day: new Date(2026, 11, 1, 12), calories: 2000, protein: 150, carbs: 200 },
    { day: new Date(2026, 11, 3, 12), calories: 2400, protein: 170, carbs: 260 },
  ],
  averageDayCount: 2,
  items: [],
  omittedItemCount: 0,
};

describe('formatFoodHistory range scope', () => {
  it('short form has the heading and the average over days with food', () => {
    const text = formatFoodHistory(BASE);

    expect(text.short).toBe(
      [
        'Food history, 2026-12-01 Tue to 2026-12-03 Thu, from the app (use only these numbers):',
        '- Average per day over 2 days with food: 2200 kcal, protein 160 g, carbs 230 g net.',
      ].join('\n')
    );
  });

  it('long form adds one line per day with food', () => {
    const text = formatFoodHistory(BASE);

    expect(text.long.split('\n').slice(2)).toEqual([
      '- 2026-12-01 Tue: 2000 kcal, protein 150 g, carbs 200 g net.',
      '- 2026-12-03 Thu: 2400 kcal, protein 170 g, carbs 260 g net.',
    ]);
  });

  it('uses the singular for one averaged day', () => {
    const text = formatFoodHistory({ ...BASE, days: [BASE.days[0]], averageDayCount: 1 });

    expect(text.short).toContain('over 1 day with food');
  });

  it('says so when nothing was logged', () => {
    const text = formatFoodHistory({ ...BASE, days: [], averageDayCount: 0 });

    expect(text.short).toContain('No food logged in these days.');
    expect(text.long).toBe(text.short);
  });
});

describe('formatFoodHistory day scope', () => {
  const DAY_INPUT: FoodHistoryInput = {
    scope: 'day',
    from: new Date(2026, 11, 3, 12),
    to: new Date(2026, 11, 3, 12),
    days: [{ day: new Date(2026, 11, 3, 12), calories: 2400, protein: 170, carbs: 260 }],
    averageDayCount: 1,
    items: [
      { mealType: 'lunch', name: 'Pasta', calories: 900, protein: 30, carbs: 150, fat: 20 },
      { mealType: 'dinner', name: 'Salmon', calories: 700, protein: 50, carbs: 20, fat: 30 },
    ],
    omittedItemCount: 0,
  };

  it('short form is the heading and the day total', () => {
    const text = formatFoodHistory(DAY_INPUT);

    expect(text.short).toBe(
      [
        'Food eaten on 2026-12-03 Thu, from the app (use only these numbers):',
        '- Total: 2400 kcal, protein 170 g, carbs 260 g net.',
      ].join('\n')
    );
  });

  it('long form lists items and the omitted count', () => {
    const text = formatFoodHistory({ ...DAY_INPUT, omittedItemCount: 3 });

    expect(text.long).toContain(
      '- lunch: Pasta, 900 kcal, protein 30 g, carbs 150 g net, fat 20 g.'
    );
    expect(text.long).toContain(
      '- dinner: Salmon, 700 kcal, protein 50 g, carbs 20 g net, fat 30 g.'
    );
    expect(text.long).toContain(
      '- 3 earlier entries are not listed; the total above includes them.'
    );
    expect(text.short).not.toContain('- lunch');
  });

  it('says so when the day has no food', () => {
    const text = formatFoodHistory({ ...DAY_INPUT, days: [], items: [] });

    expect(text.short).toContain('- Nothing logged on this day.');
  });
});
