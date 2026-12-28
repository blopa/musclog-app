import { withMealGrams } from '@/utils/mealReviewDishes';
import { trackedMealTotals } from '@/utils/trackedMealTotals';

import { logTrackedMeal, logTrackedMeals } from '../trackedMealLogging';

const mockLogTrackedEntries = jest.fn();

jest.mock('@/database/services/NutritionService', () => ({
  NutritionService: {
    logTrackedEntries: (...args: unknown[]) => mockLogTrackedEntries(...args),
  },
}));
const mockRemember = jest.fn();
jest.mock('@/database/services/FoodAliasService', () => ({
  FoodAliasService: { remember: (...args: unknown[]) => mockRemember(...args) },
}));
const mockEstimateLater = jest.fn();
jest.mock('@/services/nutrientFollowUp', () => ({
  estimateNutrientsLater: (...args: unknown[]) => mockEstimateLater(...args),
}));
jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));
jest.mock('expo-crypto', () => ({ randomUUID: () => 'group-1' }));

const date = new Date(2026, 10, 25);
const consumedTime = new Date(2026, 10, 25, 13, 30);

const chicken = {
  name: 'Chicken',
  grams: 100,
  kcal: 165,
  protein: 31,
  carbs: 0,
  fat: 3.6,
  fiber: 0,
};
const rice = {
  name: 'Rice',
  grams: 100,
  kcal: 130,
  protein: 2.7,
  carbs: 28,
  fat: 0.3,
  fiber: 0.4,
  foodId: 'food-rice',
};

describe('logTrackedMeal', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockLogTrackedEntries.mockResolvedValue([{ id: 'log-1', foodId: 'food-1' }]);
  });

  it('logs a meal of several foods as one group that keeps their ids and fiber', async () => {
    const { usedImage } = await logTrackedMeal({
      ingredients: withMealGrams([chicken, rice], 400),
      date,
      changedRows: undefined,
      mealType: 'lunch',
      mealName: 'Chicken and rice',
      imageUrl: 'file:///meal.jpg',
      consumedTime,
    });

    expect(mockLogTrackedEntries).toHaveBeenCalledTimes(1);
    expect(mockEstimateLater).toHaveBeenCalledWith([{ foodId: 'food-1', logId: 'log-1' }]);
    const [loggedDate, entries] = mockLogTrackedEntries.mock.calls[0];
    const [{ groups, mealType, consumedTime: loggedTime }] = entries;
    expect(groups).toEqual([
      {
        kind: 'foods',
        foods: [
          expect.objectContaining({ name: 'Chicken', calories: 330, protein: 62, grams: 200 }),
          expect.objectContaining({
            name: 'Rice',
            calories: 260,
            fiber: 0.8,
            grams: 200,
            foodId: 'food-rice',
          }),
        ],
        groupId: 'group-1',
        loggedMealName: 'Chicken and rice',
        imageUrl: 'file:///meal.jpg',
      },
    ]);
    expect(loggedDate).toBe(date);
    expect(mealType).toBe('lunch');
    expect(loggedTime).toBe(consumedTime);
    expect(usedImage).toBe(true);
  });

  it('logs a single food on its own, with no group, and keeps no photo when it has a food', async () => {
    const { usedImage } = await logTrackedMeal({
      ingredients: withMealGrams([rice], 150),
      date,
      changedRows: undefined,
      mealType: 'dinner',
      mealName: 'Rice',
      imageUrl: 'file:///meal.jpg',
      consumedTime,
    });

    const [, [{ groups, mealType, consumedTime: loggedTime }]] =
      mockLogTrackedEntries.mock.calls[0];
    expect(groups).toEqual([
      {
        kind: 'foods',
        foods: [
          expect.objectContaining({
            name: 'Rice',
            foodId: 'food-rice',
            fiber: 0.6,
            calories: 195,
            grams: 150,
          }),
        ],
      },
    ]);
    expect(mealType).toBe('dinner');
    expect(loggedTime).toBe(consumedTime);
    expect(usedImage).toBe(false);
  });

  it('logs the extra nutrients of an estimate, never over those of a stored food', async () => {
    const microsPer100g = { sodium: 0.4 };
    await logTrackedMeal({
      ingredients: [
        { ...chicken, microsPer100g },
        { ...rice, microsPer100g },
      ],
      changedRows: undefined,
      date,
      mealType: 'lunch',
      mealName: 'Chicken and rice',
    });

    const [, [{ groups }]] = mockLogTrackedEntries.mock.calls[0];
    const [loggedChicken, loggedRice] = groups[0].foods;
    expect(loggedChicken.microsPer100g).toEqual(microsPer100g);
    expect(loggedRice).not.toHaveProperty('microsPer100g');
  });

  it('keeps the photo on a single estimated food', async () => {
    const { usedImage } = await logTrackedMeal({
      ingredients: [chicken],
      date,
      changedRows: undefined,
      mealType: 'dinner',
      imageUrl: 'file:///meal.jpg',
      consumedTime,
    });

    expect(mockLogTrackedEntries.mock.calls[0][1][0].groups).toEqual([
      {
        kind: 'foods',
        foods: [expect.objectContaining({ name: 'Chicken' })],
        imageUrl: 'file:///meal.jpg',
      },
    ]);
    expect(usedImage).toBe(true);
  });
});

describe('logTrackedMeal by dish', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockLogTrackedEntries.mockResolvedValue([{ id: 'log-1', foodId: 'food-1' }]);
  });

  const pasta = {
    name: 'Pasta bowl',
    grams: 300,
    kcal: 1100,
    protein: 44,
    carbs: 122,
    fat: 36,
    fiber: 20,
    mealId: 'meal-1',
    item: { index: 0, name: 'Pasta bowl', said: false },
  };

  it('logs a saved meal as one meal group scaled to the grams, and keeps no photo', async () => {
    const { usedImage } = await logTrackedMeal({
      ingredients: withMealGrams([pasta], 150),
      date,
      changedRows: undefined,
      mealType: 'dinner',
      imageUrl: 'file:///meal.jpg',
      consumedTime,
    });

    expect(mockLogTrackedEntries).toHaveBeenCalledWith(date, [
      {
        groups: [{ kind: 'meal', mealId: 'meal-1', grams: 150 }],
        mealType: 'dinner',
        consumedTime,
      },
    ]);
    expect(usedImage).toBe(false);
  });

  it('logs a dish of one estimated food as its own food, with no group', async () => {
    const banana = {
      name: 'Banana',
      grams: 120,
      kcal: 107,
      protein: 1.3,
      carbs: 27,
      fat: 0.4,
      fiber: 3,
      item: { index: 0, name: 'Banana', said: false },
    };
    const yogurt = {
      name: 'Yogurt',
      grams: 150,
      kcal: 90,
      protein: 9,
      carbs: 7,
      fat: 3,
      item: { index: 1, name: 'Yogurt', said: false },
    };

    await logTrackedMeal({
      ingredients: [banana, yogurt],
      date,
      changedRows: undefined,
      mealType: 'breakfast',
      mealName: 'Breakfast',
      consumedTime,
    });

    const [, [{ groups }]] = mockLogTrackedEntries.mock.calls[0];
    expect(groups).toEqual([
      {
        kind: 'foods',
        foods: [expect.objectContaining({ name: 'Banana', grams: 120, fiber: 3 })],
      },
      {
        kind: 'foods',
        foods: [expect.objectContaining({ name: 'Yogurt', grams: 150 })],
      },
    ]);
    expect(groups[0]).not.toHaveProperty('groupId');
    expect(groups[1]).not.toHaveProperty('groupId');
  });

  it('logs a dish of several estimated foods as one group named after the dish, and keeps the photo there', async () => {
    const sauce = {
      name: 'Tomato',
      grams: 50,
      kcal: 20,
      protein: 1,
      carbs: 4,
      fat: 0.2,
      item: { index: 0, name: 'Stew', said: false },
    };
    const beans = {
      name: 'Beans',
      grams: 100,
      kcal: 130,
      protein: 9,
      carbs: 20,
      fat: 0.5,
      item: { index: 0, name: 'Stew', said: false },
    };

    const { usedImage } = await logTrackedMeal({
      ingredients: withMealGrams([sauce, beans], 75),
      date,
      changedRows: undefined,
      mealType: 'lunch',
      imageUrl: 'file:///stew.jpg',
      consumedTime,
    });

    expect(mockLogTrackedEntries).toHaveBeenCalledWith(date, [
      {
        groups: [
          {
            kind: 'foods',
            foods: [
              expect.objectContaining({ name: 'Tomato', grams: 25, calories: 10 }),
              expect.objectContaining({ name: 'Beans', grams: 50, calories: 65 }),
            ],
            groupId: 'group-1',
            loggedMealName: 'Stew',
            imageUrl: 'file:///stew.jpg',
          },
        ],
        mealType: 'lunch',
        consumedTime,
      },
    ]);
    expect(usedImage).toBe(true);
  });

  it('keeps no photo when every dish is a saved meal or a stored food', async () => {
    const { usedImage } = await logTrackedMeal({
      ingredients: [pasta, { ...rice, item: { index: 1, name: 'Rice', said: false } }],
      date,
      changedRows: undefined,
      mealType: 'dinner',
      imageUrl: 'file:///meal.jpg',
      consumedTime,
    });

    expect(mockLogTrackedEntries).toHaveBeenCalledWith(date, [
      {
        groups: [
          { kind: 'meal', mealId: 'meal-1', grams: 300 },
          {
            kind: 'foods',
            foods: [expect.objectContaining({ name: 'Rice', foodId: 'food-rice', grams: 100 })],
          },
        ],
        mealType: 'dinner',
        consumedTime,
      },
    ]);
    expect(usedImage).toBe(false);
  });
});

describe('logTrackedMeals', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockLogTrackedEntries.mockResolvedValue([{ id: 'log-1', foodId: 'food-1' }]);
  });

  it('logs every meal in one call, at its own grams, meal type and time, grouped like one meal', async () => {
    const breakfastTime = new Date(2026, 10, 25, 8, 0);

    await logTrackedMeals(date, [
      {
        ingredients: [rice],
        changedRows: undefined,
        mealType: 'breakfast',
        consumedTime: breakfastTime,
      },
      {
        ingredients: [chicken, rice],
        changedRows: undefined,
        mealType: 'lunch',
        mealName: 'Chicken and rice',
      },
    ]);

    expect(mockLogTrackedEntries).toHaveBeenCalledTimes(1);
    expect(mockLogTrackedEntries).toHaveBeenCalledWith(date, [
      {
        groups: [
          {
            kind: 'foods',
            foods: [expect.objectContaining({ name: 'Rice', grams: 100, calories: 130 })],
          },
        ],
        mealType: 'breakfast',
        consumedTime: breakfastTime,
      },
      {
        groups: [
          {
            kind: 'foods',
            foods: [
              expect.objectContaining({ name: 'Chicken', grams: 100, calories: 165 }),
              expect.objectContaining({ name: 'Rice', grams: 100, fiber: 0.4 }),
            ],
            groupId: 'group-1',
            loggedMealName: 'Chicken and rice',
          },
        ],
        mealType: 'lunch',
      },
    ]);
  });
});

describe('remembering the foods picked in a review', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockLogTrackedEntries.mockResolvedValue([{ id: 'log-1', foodId: 'food-1' }]);
  });

  const picked = { ingredients: [chicken, rice], changedRows: [1], mealType: 'lunch' as const };

  it('saves the picked rows of a meal, and only those, once it is in the diary', async () => {
    await logTrackedMeal({ ...picked, date });

    expect(mockRemember).toHaveBeenCalledTimes(1);
    expect(mockRemember).toHaveBeenCalledWith([{ name: 'Rice', foodId: 'food-rice' }]);
    expect(mockLogTrackedEntries.mock.invocationCallOrder[0]).toBeLessThan(
      mockRemember.mock.invocationCallOrder[0]
    );
  });

  it('saves the picks of a whole day in one call', async () => {
    await logTrackedMeals(date, [
      picked,
      {
        ingredients: [{ ...rice, name: 'Porridge', foodId: 'food-oats' }],
        changedRows: [0],
        mealType: 'breakfast',
      },
      { ingredients: [rice], changedRows: undefined, mealType: 'dinner' },
    ]);

    expect(mockRemember).toHaveBeenCalledTimes(1);
    expect(mockRemember).toHaveBeenCalledWith([
      { name: 'Rice', foodId: 'food-rice' },
      { name: 'Porridge', foodId: 'food-oats' },
    ]);
  });

  it('saves nothing when no row was picked', async () => {
    await logTrackedMeal({ ...picked, changedRows: undefined, date });

    expect(mockRemember).not.toHaveBeenCalled();
  });

  it('saves nothing when the meals cannot be logged', async () => {
    mockLogTrackedEntries.mockRejectedValue(new Error('disk full'));

    await expect(logTrackedMeal({ ...picked, date })).rejects.toThrow('disk full');
    await expect(logTrackedMeals(date, [picked])).rejects.toThrow('disk full');

    expect(mockRemember).not.toHaveBeenCalled();
    mockLogTrackedEntries.mockReset();
  });

  it('still reports the meal as logged when a pick cannot be saved', async () => {
    mockRemember.mockRejectedValueOnce(new Error('database is closed'));

    await expect(logTrackedMeal({ ...picked, date })).resolves.toEqual({ usedImage: false });
  });
});

describe('trackedMealTotals', () => {
  it('adds the fiber of an estimated food to its net carbs, but not of a matched food', () => {
    const estimated = {
      name: 'Bar',
      grams: 50,
      kcal: 200,
      protein: 5,
      carbs: 20,
      fat: 8,
      fiber: 5,
    };
    const totals = trackedMealTotals([estimated, rice]);

    expect(totals.carbs).toBe(25 + 28);
    expect(totals.calories).toBe(330);
    expect(totals.protein).toBeCloseTo(7.7);
    expect(totals.fat).toBeCloseTo(8.3);
    expect(totals.grams).toBe(150);
  });
});
