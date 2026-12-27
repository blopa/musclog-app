import { FunctionDeclaration } from '@google/genai';
import OpenAI from 'openai';

import { microSchemaProperties, printedMicroSchemaProperties } from './aiMicros';
import { type MealSchemaDialect, optionalSchemaProperty } from './structuredDialect';

export function foodLookupProperties(
  dialect: MealSchemaDialect,
  options: { foodId: boolean; englishName: boolean }
): { properties: Record<string, object>; required: string[] } {
  const properties: Record<string, object> = {};
  const required: string[] = [];

  if (options.foodId) {
    properties.foodId = optionalSchemaProperty(
      dialect,
      'string',
      'The reference number (the digits before "|") of the matching line in the foundation foods list',
      'when no line matches.'
    );
    if (dialect === 'openai') {
      required.push('foodId');
    }
  }

  if (options.englishName) {
    properties.englishName = {
      type: 'string',
      description:
        'The plain English name of this food (for example "broccoli", "chicken breast"), used only to look it up in a food database and never shown. The same as "name" when that is already English.',
    };
    if (dialect === 'openai' || dialect === 'gemini' || dialect === 'claude') {
      required.push('englishName');
    }
  }

  return { properties, required };
}

export const getGenerateMealPlanFunctions = (
  includeFoundationFoods: boolean = false,
  dialect: MealSchemaDialect = 'gemini'
): FunctionDeclaration[] | OpenAI.Chat.ChatCompletionCreateParams.Function[] => {
  const ingredientProperties: Record<string, object> = {
    name: { type: 'string' },
    kcal: { type: 'number' },
    carbs: { type: 'number' },
    fat: { type: 'number' },
    protein: { type: 'number' },
    fiber: { type: 'number' },
    grams: { type: 'number' },
  };
  const ingredientRequired = ['name', 'kcal', 'carbs', 'fat', 'protein', 'fiber', 'grams'];

  const lookup = foodLookupProperties(dialect, {
    foodId: includeFoundationFoods,
    englishName: false,
  });
  Object.assign(ingredientProperties, lookup.properties);
  ingredientRequired.push(...lookup.required);

  return [
    {
      name: 'generateMealPlan',
      description: 'Generates a 3-day meal plan with 4 meals per day',
      parameters: {
        type: 'object',
        properties: {
          description: {
            type: 'string',
            description: 'A brief encouraging description of the meal plan',
          },
          meals: {
            type: 'array',
            description: 'List of meals for the 3-day plan',
            minItems: 1,
            items: {
              type: 'object',
              properties: {
                day: { type: 'number', description: 'Day number (1, 2, or 3)' },
                mealType: {
                  type: 'string',
                  enum: ['breakfast', 'lunch', 'dinner', 'snack'],
                },
                name: { type: 'string', description: 'Name of the meal' },
                description: { type: 'string', description: 'Brief description of the meal' },
                ingredients: {
                  type: 'array',
                  minItems: 1,
                  items: {
                    type: 'object',
                    properties: ingredientProperties,
                    required: ingredientRequired,
                  },
                },
              },
              required: ['day', 'mealType', 'name', 'description', 'ingredients'],
            },
          },
        },
        required: ['meals', 'description'],
      },
    },
  ];
};

export const getTrackMealFunctions = (
  includeFoundationFoods: boolean = false,
  dialect: MealSchemaDialect = 'gemini'
): FunctionDeclaration[] | OpenAI.Chat.ChatCompletionCreateParams.Function[] => {
  const ingredientProperties: Record<string, object> = {
    name: {
      type: 'string',
      description: 'Name of the ingredient (e.g., "Basmati Rice", "Chicken Breast")',
    },
    kcal: { type: 'number', description: 'Kilocalories' },
    carbs: { type: 'number', description: 'Carbohydrates in grams' },
    fat: { type: 'number', description: 'Fat in grams' },
    protein: { type: 'number', description: 'Protein in grams' },
    fiber: { type: 'number', description: 'Fiber in grams' },
    grams: { type: 'number', description: 'Estimated weight of this ingredient in grams' },
  };

  const ingredientRequired = ['name', 'kcal', 'carbs', 'fat', 'protein', 'fiber', 'grams'];

  const lookup = foodLookupProperties(dialect, {
    foodId: includeFoundationFoods,
    englishName: true,
  });
  const micros = microSchemaProperties(dialect);
  Object.assign(ingredientProperties, micros.properties, lookup.properties);
  ingredientRequired.push(...micros.required, ...lookup.required);

  const ingredientSchema = {
    type: 'object',
    properties: ingredientProperties,
    required: ingredientRequired,
  };

  return [
    {
      name: 'trackMeal',
      description:
        'Break down one or more meals into their ingredients and estimate macronutrients. Group ingredients by meal type.',
      parameters: {
        type: 'object',
        properties: {
          meals: {
            type: 'array',
            description: 'List of meals identified in the message. Use one entry per meal type.',
            minItems: 1,
            items: {
              type: 'object',
              properties: {
                mealType: {
                  type: 'string',
                  enum: ['breakfast', 'lunch', 'dinner', 'snack'],
                  description: 'Type of meal',
                },
                mealName: {
                  type: 'string',
                  description:
                    'The name of the dish or meal (e.g. "Butter Chicken", "Caesar Salad"). Use the specific dish name, not the meal type.',
                },
                ingredients: {
                  type: 'array',
                  description: 'List of ingredients in this meal',
                  minItems: 1,
                  items: ingredientSchema,
                },
              },
              required: ['mealType', 'mealName', 'ingredients'],
            },
          },
        },
        required: ['meals'],
      },
    },
  ];
};

export const getRecipeExtractionFunctions = (
  includeFoundationFoods: boolean = false,
  dialect: MealSchemaDialect = 'gemini'
): FunctionDeclaration[] | OpenAI.Chat.ChatCompletionCreateParams.Function[] => {
  const ingredientProperties: Record<string, object> = {
    name: { type: 'string', description: 'Name of the ingredient' },
    grams: { type: 'number', description: 'Estimated weight in grams' },
  };
  const ingredientRequired = ['name', 'grams'];

  const lookup = foodLookupProperties(dialect, {
    foodId: includeFoundationFoods,
    englishName: true,
  });
  Object.assign(ingredientProperties, lookup.properties);
  ingredientRequired.push(...lookup.required);

  return [
    {
      name: 'extractRecipe',
      description: 'Break down a meal into its ingredients with estimated gram amounts.',
      parameters: {
        type: 'object',
        properties: {
          meals: {
            type: 'array',
            minItems: 1,
            items: {
              type: 'object',
              properties: {
                mealType: {
                  type: 'string',
                  enum: ['breakfast', 'lunch', 'dinner', 'snack'],
                  description: 'Type of meal',
                },
                mealName: {
                  type: 'string',
                  description:
                    'The name of the dish or meal (e.g. "Butter Chicken", "Caesar Salad"). Use the specific dish name, not the meal type.',
                },
                ingredients: {
                  type: 'array',
                  minItems: 1,
                  items: {
                    type: 'object',
                    properties: ingredientProperties,
                    required: ingredientRequired,
                  },
                },
              },
              required: ['mealType', 'mealName', 'ingredients'],
            },
          },
        },
        required: ['meals'],
      },
    },
  ];
};

export const getEstimateMissingIngredientsFunctions = (
  dialect: MealSchemaDialect = 'gemini'
): FunctionDeclaration[] | OpenAI.Chat.ChatCompletionCreateParams.Function[] => {
  const micros = microSchemaProperties(dialect);

  return [
    {
      name: 'estimateMissingIngredients',
      description:
        'Estimate macronutrients for a list of ingredients that have known gram weights.',
      parameters: {
        type: 'object',
        properties: {
          ingredients: {
            type: 'array',
            minItems: 1,
            items: {
              type: 'object',
              properties: {
                name: { type: 'string', description: 'Name of the ingredient' },
                kcal: { type: 'number', description: 'Kilocalories' },
                protein: { type: 'number', description: 'Protein in grams' },
                carbs: { type: 'number', description: 'Carbohydrates in grams' },
                fat: { type: 'number', description: 'Fat in grams' },
                fiber: { type: 'number', description: 'Fiber in grams' },
                grams: { type: 'number', description: 'Weight of this ingredient in grams' },
                ...micros.properties,
              },
              required: [
                'name',
                'kcal',
                'protein',
                'carbs',
                'fat',
                'fiber',
                'grams',
                ...micros.required,
              ],
            },
          },
        },
        required: ['ingredients'],
      },
    },
  ];
};

export const getEstimateMacrosFunctions = (
  dialect: MealSchemaDialect
): FunctionDeclaration[] | OpenAI.Chat.ChatCompletionCreateParams.Function[] => {
  const barcodeDescription =
    'Product barcode (EAN/UPC), only if its digits are printed on the label. Never guess or make one up.';
  const isStrict = dialect === 'openai';
  const printed = printedMicroSchemaProperties(dialect);
  const properties = {
    name: {
      type: 'string',
      description: 'Name of the food item',
    },
    energyText: {
      type: 'string',
      description: 'The energy copied exactly as printed on the label, with its unit',
    },
    carbs: {
      type: 'number',
      description: 'Carbohydrates in grams',
    },
    fat: {
      type: 'number',
      description: 'Fat in grams',
    },
    protein: {
      type: 'number',
      description: 'Protein in grams',
    },
    fiber: {
      type: 'number',
      description: 'Fiber in grams',
    },
    grams: {
      type: 'number',
      description: 'Total weight of the food item',
    },
    ...printed.properties,
    barcode: optionalSchemaProperty(dialect, 'string', barcodeDescription, 'when none is.'),
  };
  const required = ['name', 'energyText', 'carbs', 'fat', 'protein', 'fiber', 'grams'];

  return [
    {
      name: 'estimateMacros',
      description: 'Estimates macronutrients for a food item',
      parameters: {
        type: 'object',
        properties,
        required: isStrict ? [...required, ...printed.required, 'barcode'] : required,
      },
    },
  ];
};
