import { FunctionDeclaration } from '@google/genai';
import OpenAI from 'openai';

import { prompts } from '@/utils/promptText';

import { printedMicroSchemaProperties } from './aiMicros';
import {
  isCloudDialect,
  type MealSchemaDialect,
  optionalSchemaProperty,
} from './structuredDialect';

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
      prompts.foodSchemas.fields.foodId,
      prompts.foodSchemas.fields.foodIdMissing
    );
    if (dialect === 'openai') {
      required.push('foodId');
    }
  }

  if (options.englishName) {
    properties.englishName = {
      type: 'string',
      description: prompts.foodSchemas.fields.englishName,
    };
    if (isCloudDialect(dialect)) {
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
      description: prompts.foodSchemas.mealPlan.description,
      parameters: {
        type: 'object',
        properties: {
          description: {
            type: 'string',
            description: prompts.foodSchemas.mealPlan.planDescription,
          },
          meals: {
            type: 'array',
            description: prompts.foodSchemas.mealPlan.meals,
            minItems: 1,
            items: {
              type: 'object',
              properties: {
                day: { type: 'number', description: prompts.foodSchemas.mealPlan.day },
                mealType: {
                  type: 'string',
                  enum: ['breakfast', 'lunch', 'dinner', 'snack'],
                },
                name: { type: 'string', description: prompts.foodSchemas.fields.mealName },
                description: {
                  type: 'string',
                  description: prompts.foodSchemas.mealPlan.mealDescription,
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
      description: prompts.foodSchemas.fields.ingredientNameExample,
    },
    kcal: { type: 'number', description: prompts.foodSchemas.fields.kilocalories },
    carbs: { type: 'number', description: prompts.foodSchemas.fields.carbohydratesGrams },
    fat: { type: 'number', description: prompts.foodSchemas.fields.fatGrams },
    protein: { type: 'number', description: prompts.foodSchemas.fields.proteinGrams },
    fiber: { type: 'number', description: prompts.foodSchemas.fields.fiberGrams },
    grams: { type: 'number', description: prompts.foodSchemas.fields.ingredientEstimatedGrams },
  };

  const ingredientRequired = ['name', 'kcal', 'carbs', 'fat', 'protein', 'fiber', 'grams'];

  const lookup = foodLookupProperties(dialect, {
    foodId: includeFoundationFoods,
    englishName: true,
  });
  Object.assign(ingredientProperties, lookup.properties);
  ingredientRequired.push(...lookup.required);

  const ingredientSchema = {
    type: 'object',
    properties: ingredientProperties,
    required: ingredientRequired,
  };

  return [
    {
      name: 'trackMeal',
      description: prompts.foodSchemas.trackMeal.description,
      parameters: {
        type: 'object',
        properties: {
          meals: {
            type: 'array',
            description: prompts.foodSchemas.trackMeal.meals,
            minItems: 1,
            items: {
              type: 'object',
              properties: {
                mealType: {
                  type: 'string',
                  enum: ['breakfast', 'lunch', 'dinner', 'snack'],
                  description: prompts.foodSchemas.fields.mealType,
                },
                mealName: {
                  type: 'string',
                  description: prompts.foodSchemas.fields.dishMealName,
                },
                ingredients: {
                  type: 'array',
                  description: prompts.foodSchemas.trackMeal.ingredients,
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
    name: { type: 'string', description: prompts.foodSchemas.fields.ingredientName },
    grams: { type: 'number', description: prompts.foodSchemas.fields.estimatedGrams },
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
      description: prompts.foodSchemas.recipe.description,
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
                  description: prompts.foodSchemas.fields.mealType,
                },
                mealName: {
                  type: 'string',
                  description: prompts.foodSchemas.fields.dishMealName,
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

export const getEstimateMissingIngredientsFunctions = ():
  FunctionDeclaration[] | OpenAI.Chat.ChatCompletionCreateParams.Function[] => {
  return [
    {
      name: 'estimateMissingIngredients',
      description: prompts.foodSchemas.missingIngredients.description,
      parameters: {
        type: 'object',
        properties: {
          ingredients: {
            type: 'array',
            minItems: 1,
            items: {
              type: 'object',
              properties: {
                name: { type: 'string', description: prompts.foodSchemas.fields.ingredientName },
                kcal: { type: 'number', description: prompts.foodSchemas.fields.kilocalories },
                protein: { type: 'number', description: prompts.foodSchemas.fields.proteinGrams },
                carbs: {
                  type: 'number',
                  description: prompts.foodSchemas.fields.carbohydratesGrams,
                },
                fat: { type: 'number', description: prompts.foodSchemas.fields.fatGrams },
                fiber: { type: 'number', description: prompts.foodSchemas.fields.fiberGrams },
                grams: { type: 'number', description: prompts.foodSchemas.fields.ingredientGrams },
              },
              required: ['name', 'kcal', 'protein', 'carbs', 'fat', 'fiber', 'grams'],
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
  const isStrict = dialect === 'openai';
  const printed = printedMicroSchemaProperties(dialect);
  const properties = {
    name: {
      type: 'string',
      description: prompts.foodSchemas.fields.foodItemName,
    },
    energyText: {
      type: 'string',
      description: prompts.foodSchemas.fields.energyText,
    },
    carbs: {
      type: 'number',
      description: prompts.foodSchemas.fields.carbohydratesGrams,
    },
    fat: {
      type: 'number',
      description: prompts.foodSchemas.fields.fatGrams,
    },
    protein: {
      type: 'number',
      description: prompts.foodSchemas.fields.proteinGrams,
    },
    fiber: {
      type: 'number',
      description: prompts.foodSchemas.fields.fiberGrams,
    },
    grams: {
      type: 'number',
      description: prompts.foodSchemas.fields.totalGrams,
    },
    ...printed.properties,
    barcode: optionalSchemaProperty(
      dialect,
      'string',
      prompts.foodSchemas.fields.barcode,
      prompts.foodSchemas.fields.barcodeMissing
    ),
  };
  const required = ['name', 'energyText', 'carbs', 'fat', 'protein', 'fiber', 'grams'];

  return [
    {
      name: 'estimateMacros',
      description: prompts.foodSchemas.estimateMacros.description,
      parameters: {
        type: 'object',
        properties,
        required: isStrict ? [...required, ...printed.required, 'barcode'] : required,
      },
    },
  ];
};
