import {
  editedMealTime,
  foodDayMealName,
  foodDayMealTime,
  foodDayMealType,
} from '@/utils/foodDayReview';

const day = new Date(2026, 10, 7);
const hourAndMinute = (date: Date) => [date.getHours(), date.getMinutes()];
const dayOf = (date: Date) => [date.getFullYear(), date.getMonth(), date.getDate()];
const food = (name: string) => ({ name, kcal: 100, protein: 1, carbs: 1, fat: 1, grams: 100 });

describe('foodDayMealTime', () => {
  const earlyMorning = new Date(2026, 10, 8, 9, 30);

  it.each([
    ['breakfast', 8],
    ['lunch', 13],
    ['snack', 16],
    ['dinner', 19],
    ['other', 12],
  ] as const)('gives a %s with no stated time its typical hour on a past day', (mealType, hour) => {
    const time = foodDayMealTime({ mealType }, day, earlyMorning);

    expect(hourAndMinute(time)).toEqual([hour, 0]);
    expect(dayOf(time)).toEqual([2026, 10, 7]);
  });

  it('caps a typical hour at now when the day is today', () => {
    const now = new Date(2026, 10, 7, 11, 20);

    expect(foodDayMealTime({ mealType: 'dinner' }, day, now)).toEqual(now);
    expect(hourAndMinute(foodDayMealTime({ mealType: 'breakfast' }, day, now))).toEqual([8, 0]);
  });

  it('keeps a stated time, even a later one than now', () => {
    const now = new Date(2026, 10, 7, 11, 20);
    const time = foodDayMealTime({ mealType: 'dinner', time: '21:45' }, day, now);

    expect(hourAndMinute(time)).toEqual([21, 45]);
    expect(dayOf(time)).toEqual([2026, 10, 7]);
  });
});

describe('editedMealTime', () => {
  const shown = new Date(2026, 10, 7, 13, 0);

  it('leaves the time unset when neither the meal type nor the time changed', () => {
    expect(
      editedMealTime({ mealType: 'lunch' }, shown, { mealType: 'lunch', time: new Date(shown) })
    ).toBeUndefined();
    expect(
      editedMealTime({ mealType: 'lunch', time: '12:10' }, shown, {
        mealType: 'lunch',
        time: shown,
      })
    ).toBe('12:10');
  });

  it('fixes the edited time when the time changed', () => {
    expect(
      editedMealTime({ mealType: 'lunch' }, shown, {
        mealType: 'lunch',
        time: new Date(2026, 10, 7, 14, 5),
      })
    ).toBe('14:05');
  });

  it('keeps the shown time when only the meal type changed', () => {
    expect(editedMealTime({ mealType: 'lunch' }, shown, { mealType: 'dinner', time: shown })).toBe(
      '13:00'
    );
  });
});

describe('foodDayMealType', () => {
  it('keeps the stated meal type', () => {
    expect(foodDayMealType('snack', '08:00')).toBe('snack');
  });

  it.each([
    ['07:30', 'breakfast'],
    ['12:00', 'lunch'],
    ['19:00', 'dinner'],
    ['23:00', 'snack'],
  ] as const)('infers it from the stated time %s', (time, mealType) => {
    expect(foodDayMealType(undefined, time)).toBe(mealType);
  });

  it('falls back to other with neither', () => {
    expect(foodDayMealType(undefined)).toBe('other');
  });
});

describe('foodDayMealName', () => {
  it('names one food after itself, whatever the file called the meal', () => {
    expect(foodDayMealName({ ingredients: [food('Oats')], mealName: 'Breakfast bowl' })).toBe(
      'Oats'
    );
  });

  it('uses the meal name for several foods', () => {
    expect(
      foodDayMealName({ ingredients: [food('Oats'), food('Milk')], mealName: 'Porridge' })
    ).toBe('Porridge');
  });

  it('joins the food names when several foods have no meal name', () => {
    expect(foodDayMealName({ ingredients: [food('Oats'), food('Milk')] })).toBe('Oats, Milk');
  });
});
