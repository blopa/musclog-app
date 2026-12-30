import { FunctionDeclaration } from '@google/genai';
import OpenAI from 'openai';

import { prompts, promptText } from '@/utils/promptText';

export const getOnDeviceLabelPrompt = (names: string[]): string =>
  promptText(prompts.onDeviceLabels.labels, { names: JSON.stringify(names) });

export const getOnDeviceLabelUserMessage = (): string => prompts.onDeviceLabels.userMessage;

export const getOnDeviceLabelFunctions = ():
  FunctionDeclaration[] | OpenAI.Chat.ChatCompletionCreateParams.Function[] => [
  {
    name: 'estimateLabels',
    description: prompts.onDeviceLabels.schema.labelsDescription,
    parameters: {
      type: 'object',
      properties: {
        foods: {
          type: 'array',
          minItems: 1,
          items: {
            type: 'object',
            properties: {
              name: { type: 'string', description: prompts.foodSchemas.fields.foodName },
              kcal: { type: 'number', description: prompts.onDeviceLabels.schema.kilocalories },
              protein: { type: 'number', description: prompts.onDeviceLabels.schema.protein },
              carbs: { type: 'number', description: prompts.onDeviceLabels.schema.carbs },
              fat: { type: 'number', description: prompts.onDeviceLabels.schema.fat },
            },
            required: ['name', 'kcal', 'protein', 'carbs', 'fat'],
          },
        },
      },
      required: ['foods'],
    },
  },
];

export const getOnDeviceFiberPrompt = (names: string[]): string =>
  promptText(prompts.onDeviceLabels.fiber, { names: JSON.stringify(names) });

export const getOnDeviceFiberFunctions = ():
  FunctionDeclaration[] | OpenAI.Chat.ChatCompletionCreateParams.Function[] => [
  {
    name: 'estimateFiber',
    description: prompts.onDeviceLabels.schema.fiberDescription,
    parameters: {
      type: 'object',
      properties: {
        foods: {
          type: 'array',
          minItems: 1,
          items: {
            type: 'object',
            properties: {
              name: { type: 'string', description: prompts.foodSchemas.fields.foodName },
              fiber: { type: 'number', description: prompts.onDeviceLabels.schema.fiber },
            },
            required: ['name', 'fiber'],
          },
        },
      },
      required: ['foods'],
    },
  },
];
