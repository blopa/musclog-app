import { FunctionDeclaration } from '@google/genai';
import OpenAI from 'openai';

import { foodLookupProperties } from '@/utils/aiToolSchemas';
import { prompts, promptText } from '@/utils/promptText';

import type { MealSchemaDialect } from './structuredDialect';

export const getSavedItemMatchRequest = (): string => prompts.mealItems.savedMatch.request;

export const getMealItemListPrompt = ({
  language,
  photos,
  maxItems,
}: {
  language?: string;
  photos: boolean;
  maxItems: number;
}): string => {
  const text = prompts.mealItems.list;
  const sections = [
    promptText(text.intro, { source: photos ? text.sourcePhotos : text.sourceMessage }),
    promptText(text.entryRules),
    photos ? text.phrasePhotos : text.phraseMessage,
    photos ? text.gramsPhotos : text.gramsMessage,
    text.mealType,
    promptText(text.maxItems, { maxItems }),
  ];

  if (language) {
    sections.push(promptText(text.language, { language }));
  }

  return sections.join('\n');
};

export const getMealItemListFunctions = (
  dialect: MealSchemaDialect,
  { photos }: { photos: boolean }
): FunctionDeclaration[] | OpenAI.Chat.ChatCompletionCreateParams.Function[] => {
  const english = foodLookupProperties(dialect, { foodId: false, englishName: true });
  const grams =
    dialect === 'openai' && !photos
      ? { type: ['number', 'null'], description: prompts.mealItems.listSchema.gramsStated }
      : { type: 'number', description: prompts.mealItems.listSchema.grams };
  const gramsRequired = dialect === 'openai' || (photos && dialect !== 'optional');

  return [
    {
      name: 'listMealItems',
      description: prompts.mealItems.listSchema.description,
      parameters: {
        type: 'object',
        properties: {
          items: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                name: { type: 'string', description: prompts.mealItems.listSchema.name },
                phrase: { type: 'string', description: prompts.mealItems.listSchema.phrase },
                grams,
                mealType: { type: 'string', enum: ['breakfast', 'lunch', 'dinner', 'snack'] },
                ...english.properties,
              },
              required: [
                'name',
                'phrase',
                'mealType',
                ...(gramsRequired ? ['grams'] : []),
                ...english.required,
              ],
            },
          },
        },
        required: ['items'],
      },
    },
  ];
};

export const getSavedItemMatchPrompt = (dishes: readonly string[], listing: string): string =>
  [
    promptText(prompts.mealItems.savedMatch.savedIntro),
    '```',
    listing,
    '```',
    prompts.mealItems.savedMatch.eatenIntro,
    '```',
    ...dishes.map((dish, index) => `${index + 1}. ${dish.replace(/[`\s]+/g, ' ')}`),
    '```',
    promptText(prompts.mealItems.savedMatch.rules),
  ].join('\n');

export const getSavedItemMatchFunctions = ():
  FunctionDeclaration[] | OpenAI.Chat.ChatCompletionCreateParams.Function[] => [
  {
    name: 'matchSavedItems',
    description: prompts.mealItems.savedMatchSchema.description,
    parameters: {
      type: 'object',
      properties: {
        matches: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              item: { type: 'number', description: prompts.mealItems.savedMatchSchema.item },
              ref: { type: 'number', description: prompts.mealItems.savedMatchSchema.ref },
            },
            required: ['item', 'ref'],
          },
        },
      },
      required: ['matches'],
    },
  },
];

export const getDishScopeNote = (
  dishes: readonly string[],
  { photos, logged }: { photos: boolean; logged: readonly string[] }
): string => {
  const names = (list: readonly string[]) => list.join('; ');
  const text = prompts.mealItems.dishScope;
  const lines = [
    promptText(text.onePerDish, { dishes: names(dishes) }),
    ...(photos ? [text.onlyThose] : []),
    ...(logged.length > 0 ? [promptText(text.leaveOut, { logged: names(logged) })] : []),
  ];

  return lines.join(' ');
};
