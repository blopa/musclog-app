import { FunctionDeclaration } from '@google/genai';
import OpenAI from 'openai';

import { foodLookupProperties } from '@/utils/aiToolSchemas';
import { prompts, promptText } from '@/utils/promptText';

import type { MealSchemaDialect } from './structuredDialect';

export const getMealReviewPrompt = (
  meal: {
    mealName?: string;
    ingredients: {
      name: string;
      grams: number;
      kcal: number;
      protein: number;
      carbs: number;
      fat: number;
    }[];
  },
  language?: string
): string => {
  const sections = [
    promptText(prompts.mealReview.intro, {
      mealName: meal.mealName ?? prompts.mealReview.unnamedMeal,
    }),
    '```json',
    JSON.stringify(
      meal.ingredients.map(({ name, grams, kcal, protein, carbs, fat }) => ({
        name,
        grams,
        kcal,
        protein,
        carbs,
        fat,
      })),
      null,
      2
    ),
    '```',
    promptText(prompts.mealReview.instructions),
  ];

  if (language) {
    sections.push(promptText(prompts.mealReview.ingredientLanguage, { language }));
  }

  return sections.join('\n');
};

export const getMealReviewFunctions = (
  dialect: MealSchemaDialect = 'gemini'
): FunctionDeclaration[] | OpenAI.Chat.ChatCompletionCreateParams.Function[] => {
  const added = foodLookupProperties(dialect, { foodId: false, englishName: true });

  return [
    {
      name: 'reviewMealEstimate',
      description: prompts.mealReview.schema.description,
      parameters: {
        type: 'object',
        properties: {
          missingIngredients: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                name: { type: 'string', description: prompts.mealReview.schema.eatenName },
                grams: { type: 'number', description: prompts.foodSchemas.fields.estimatedGrams },
                ...added.properties,
              },
              required: ['name', 'grams', ...added.required],
            },
          },
          corrections: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                name: { type: 'string', description: prompts.mealReview.schema.listedName },
                grams: { type: 'number', description: prompts.mealReview.schema.correctedGrams },
              },
              required: ['name', 'grams'],
            },
          },
        },
        required: ['missingIngredients', 'corrections'],
      },
    },
  ];
};

export const getMealObservationPrompt = (language?: string): string => {
  const sections = [promptText(prompts.mealReview.observation.instructions)];

  if (language) {
    sections.push(promptText(prompts.mealReview.observation.language, { language }));
  }

  return sections.join('\n');
};

export const getMealObservationFunctions = ():
  FunctionDeclaration[] | OpenAI.Chat.ChatCompletionCreateParams.Function[] => [
  {
    name: 'observeMeal',
    description: prompts.mealReview.observation.schema.description,
    parameters: {
      type: 'object',
      properties: {
        mealCount: { type: 'number', description: prompts.mealReview.observation.schema.mealCount },
        scene: {
          type: 'string',
          description: prompts.mealReview.observation.schema.scene,
        },
        setting: {
          type: 'string',
          description: prompts.mealReview.observation.schema.setting,
        },
        container: {
          type: 'string',
          description: prompts.mealReview.observation.schema.container,
        },
        containerSize: {
          type: 'string',
          description: prompts.mealReview.observation.schema.containerSize,
        },
        scaleCues: {
          type: 'array',
          items: { type: 'string' },
          description: prompts.mealReview.observation.schema.scaleCues,
        },
        items: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              name: { type: 'string', description: prompts.foodSchemas.fields.foodName },
              portion: {
                type: 'string',
                description: prompts.mealReview.observation.schema.portion,
              },
              preparation: {
                type: 'string',
                description: prompts.mealReview.observation.schema.preparation,
              },
              confidence: { type: 'string', enum: ['high', 'medium', 'low'] },
            },
            required: ['name', 'portion', 'preparation', 'confidence'],
          },
        },
        addedFats: { type: 'array', items: { type: 'string' } },
        extras: { type: 'array', items: { type: 'string' } },
        uncertain: { type: 'array', items: { type: 'string' } },
      },
      required: [
        'mealCount',
        'scene',
        'setting',
        'container',
        'containerSize',
        'scaleCues',
        'items',
        'addedFats',
        'extras',
        'uncertain',
      ],
    },
  },
];

export function getMultiPhotoMealNote(photoCount: number): string {
  if (photoCount <= 1) {
    return '';
  }

  return promptText(prompts.mealReview.multiPhotoNote, { photoCount });
}
