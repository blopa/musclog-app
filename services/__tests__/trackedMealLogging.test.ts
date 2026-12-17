import { trackedMealTotals } from '@/utils/trackedMealTotals';

import { logTrackedMeal } from '../trackedMealLogging';

const mockLogCustomMeal = jest.fn();
const mockLogCustomMealsBatch = jest.fn();
const mockLogTrackedGroups = jest.fn();

jest.mock('@/database/services/NutritionService', () => ({
  NutritionService: {
    logCustomMeal: (...args: unknown[]) => mockLogCustomMeal(...args),
    logCustomMealsBatch: (...args: unknown[]) => mockLogCustomMealsBatch(...args),
    logTrackedGroups: (...args: unknown[]) => mockLogTrackedGroups(...args),
  },
}));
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
  beforeEach(() => jest.clearAllMocks());

  it('logs a meal of several foods as separate foods that keep their ids and fiber', async () => {
    await logTrackedMeal({
      ingredients: [chicken, rice],
      date,
      mealType: 'lunch',
      portionGrams: 400,
      mealName: 'Chicken and rice',
      imageUrl: 'file:///meal.jpg',
      consumedTime,
    });

    expect(mockLogCustomMeal).not.toHaveBeenCalled();
    expect(mockLogCustomMealsBatch).toHaveBeenCalledTimes(1);
    const [foods, loggedDate, mealType, options] = mockLogCustomMealsBatch.mock.calls[0];
    expect(foods).toEqual([
      expect.objectContaining({ name: 'Chicken', calories: 330, protein: 62, grams: 200 }),
      expect.objectContaining({
        name: 'Rice',
        calories: 260,
        fiber: 0.8,
        grams: 200,
        foodId: 'food-rice',
      }),
    ]);
    expect(loggedDate).toBe(date);
    expect(mealType).toBe('lunch');
    expect(options).toEqual({
      groupId: 'group-1',
      loggedMealName: 'Chicken and rice',
      imageUrl: 'file:///meal.jpg',
      consumedTime,
    });
  });

  it('logs a single food on its own, with no meal name, linked to its food when it has one', async () => {
    await logTrackedMeal({
      ingredients: [rice],
      date,
      mealType: 'dinner',
      portionGrams: 150,
      mealName: 'Rice',
      imageUrl: 'file:///meal.jpg',
      consumedTime,
    });

    expect(mockLogCustomMealsBatch).not.toHaveBeenCalled();
    const [food, , mealType, grams, options] = mockLogCustomMeal.mock.calls[0];
    expect(food).toEqual(
      expect.objectContaining({ name: 'Rice', foodId: 'food-rice', fiber: 0.6, calories: 195 })
    );
    expect(food.imageUrl).toBeUndefined();
    expect(mealType).toBe('dinner');
    expect(grams).toBe(150);
    expect(options).toEqual({ consumedTime });
  });
});

describe('logTrackedMeal by dish', () => {
  beforeEach(() => jest.clearAllMocks());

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
      ingredients: [pasta],
      date,
      mealType: 'dinner',
      portionGrams: 150,
      imageUrl: 'file:///meal.jpg',
      consumedTime,
    });

    expect(mockLogTrackedGroups).toHaveBeenCalledWith(
      [{ kind: 'meal', mealId: 'meal-1', grams: 150 }],
      date,
      'dinner',
      { consumedTime }
    );
    expect(mockLogCustomMeal).not.toHaveBeenCalled();
    expect(mockLogCustomMealsBatch).not.toHaveBeenCalled();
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
      mealType: 'breakfast',
      portionGrams: 270,
      mealName: 'Breakfast',
      consumedTime,
    });

    const [groups] = mockLogTrackedGroups.mock.calls[0];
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
      ingredients: [sauce, beans],
      date,
      mealType: 'lunch',
      portionGrams: 75,
      imageUrl: 'file:///stew.jpg',
      consumedTime,
    });

    expect(mockLogTrackedGroups).toHaveBeenCalledWith(
      [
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
      date,
      'lunch',
      { consumedTime }
    );
    expect(usedImage).toBe(true);
  });

  it('keeps no photo when every dish is a saved meal or a stored food', async () => {
    const { usedImage } = await logTrackedMeal({
      ingredients: [pasta, { ...rice, item: { index: 1, name: 'Rice', said: false } }],
      date,
      mealType: 'dinner',
      portionGrams: 400,
      imageUrl: 'file:///meal.jpg',
      consumedTime,
    });

    expect(mockLogTrackedGroups).toHaveBeenCalledWith(
      [
        { kind: 'meal', mealId: 'meal-1', grams: 300 },
        {
          kind: 'foods',
          foods: [expect.objectContaining({ name: 'Rice', foodId: 'food-rice', grams: 100 })],
        },
      ],
      date,
      'dinner',
      { consumedTime }
    );
    expect(usedImage).toBe(false);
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
