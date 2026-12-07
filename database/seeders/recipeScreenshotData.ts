export type RecipeScreenshotFood = {
  name: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
  gramsPerMl?: number;
};

export const RECIPE_SCREENSHOT_FOODS = {
  tomatoes: {
    name: 'Diced tomatoes',
    calories: 20,
    protein: 1,
    carbs: 4,
    fat: 0.1,
    fiber: 1,
    gramsPerMl: 1.04,
  },
  oliveOil: {
    name: 'Olive oil',
    calories: 884,
    protein: 0,
    carbs: 0,
    fat: 100,
    fiber: 0,
    gramsPerMl: 0.91,
  },
  onion: { name: 'Onion', calories: 40, protein: 1.1, carbs: 9.3, fat: 0.1, fiber: 1.7 },
  pasta: { name: 'Lasagna sheets', calories: 350, protein: 12, carbs: 72, fat: 1.5, fiber: 3 },
  mozzarella: { name: 'Mozzarella', calories: 280, protein: 22, carbs: 2.2, fat: 22, fiber: 0 },
  beans: { name: 'Kidney beans', calories: 127, protein: 8.7, carbs: 22.8, fat: 0.5, fiber: 6.4 },
  milk: {
    name: 'Whole milk',
    calories: 61,
    protein: 3.2,
    carbs: 4.8,
    fat: 3.3,
    fiber: 0,
    gramsPerMl: 1.03,
  },
  flour: { name: 'Plain flour', calories: 364, protein: 10, carbs: 76, fat: 1, fiber: 2.7 },
} as const satisfies Record<string, RecipeScreenshotFood>;

export const RECIPE_SCREENSHOT_MEAL_NAMES = {
  sauce: 'Tomato sauce',
  lasagna: 'Lasagna',
  chili: 'Chili',
} as const;
