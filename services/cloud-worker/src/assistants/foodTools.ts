import type { McpServer } from '@modelcontextprotocol/server';
import { z } from 'zod';

import { oneDecimal } from '../rows';
import { Diary, type EstimatedFood, type FoodToLog, MEALS } from './diary';
import {
  dayField,
  foodOut,
  gramsField,
  nutrientFields,
  nutrientsIn,
  servingsField,
  timeField,
} from './fields';
import { FoodShelf, type KnownFood } from './foods';
import { type Person, requireRecentDay } from './person';
import { addTool, type ToolGate } from './toolbox';
import { ToolError } from './toolError';

const MAX_FOODS_PER_CALL = 20;
const MAX_RESULTS = 20;
const DAYS_AHEAD = 7;

const foodField = z.object({
  food_id: z.string().max(160).optional().describe('From find_food. Leave out for an estimate'),
  grams: gramsField.optional().describe('Weight of the whole amount eaten'),
  servings: servingsField
    .optional()
    .describe('Only for a food that find_food lists per serving, instead of grams'),
  name: z
    .string()
    .trim()
    .min(1)
    .max(120)
    .optional()
    .describe('What was eaten, in the language of the person. Needed for an estimate'),
  ...z.object(nutrientFields).partial().shape,
});

const LOG_FOOD = z.object({
  foods: z.array(foodField).min(1).max(MAX_FOODS_PER_CALL),
  meal: z.enum(MEALS),
  day: dayField.optional().describe('YYYY-MM-DD. Leave out for today'),
  time: timeField.optional().describe('HH:MM, 24-hour, when they ate it. Leave out for now'),
});

const FIND_FOOD = z.object({
  query: z.string().trim().min(1).max(80).describe('One or two words, such as "greek yogurt"'),
  limit: z.number().int().min(1).max(MAX_RESULTS).default(8),
});

function estimateFrom(food: z.output<typeof foodField>): EstimatedFood {
  const { calories, protein, netCarbs, fat, fiber = 0 } = nutrientsIn(food);

  if (
    food.name === undefined ||
    food.grams === undefined ||
    calories === undefined ||
    protein === undefined ||
    netCarbs === undefined ||
    fat === undefined
  ) {
    throw new ToolError(
      'A food without a food_id needs a name, grams, calories_kcal, protein_g, net_carbs_g and fat_g. Estimate what the person did not say. Nothing was logged.'
    );
  }

  return { name: food.name, grams: food.grams, calories, protein, netCarbs, fat, fiber };
}

function amountOf(known: KnownFood, food: z.output<typeof foodField>): number {
  const amount = known.isPerServing ? food.servings : food.grams;

  if (amount === undefined) {
    throw new ToolError(
      `${known.name} needs ${known.isPerServing ? 'servings' : 'grams'}. Nothing was logged.`
    );
  }

  return amount;
}

function foundOut(food: KnownFood) {
  return {
    food_id: food.id,
    name: food.name,
    brand: food.brand || undefined,
    description: food.description || undefined,
    from: food.isBuiltIn ? 'built-in list' : 'their own foods',
    counted: food.isPerServing ? 'per serving' : 'per 100 g',
    calories_kcal: oneDecimal(food.calories),
    protein_g: oneDecimal(food.protein),
    net_carbs_g: oneDecimal(Math.max(0, food.carbs - food.fiber)),
    fat_g: oneDecimal(food.fat),
    fiber_g: oneDecimal(food.fiber),
  };
}

export function addFoodTools(server: McpServer, gate: ToolGate, person: Person): void {
  const shelf = new FoodShelf(person.documents);
  const diary = new Diary(person.timeZone, person.documents, person.now);

  addTool(server, gate, {
    name: 'find_food',
    title: 'Find a food',
    description:
      'Searches the foods this person has saved or eaten before, then a built-in list of basic foods with English names. Use it before logging a food they probably eat often or name by brand. When nothing fits, log an estimate instead.',
    does: 'read',
    input: FIND_FOOD,
    run: async ({ query, limit }) => ({
      foods: (await shelf.search(query, limit)).map(foundOut),
    }),
  });

  addTool(server, gate, {
    name: 'log_food',
    title: 'Log food',
    description:
      'Adds what the person ate to their Musclog diary. Give each food either a food_id from find_food with its amount, or a name with grams and nutrients you estimate. Log only what they say they ate. The same call repeated within a minute adds nothing.',
    does: 'add',
    input: LOG_FOOD,
    run: async ({ foods, meal, day, time }) => {
      if (day) {
        requireRecentDay(person, day, DAYS_AHEAD);
      }

      const known = await shelf.take(foods.flatMap(({ food_id: id }) => id ?? []));
      const wanted = foods.map((food): FoodToLog => {
        const found = food.food_id === undefined ? undefined : known.get(food.food_id);

        if (!found) {
          return { estimate: estimateFrom(food) };
        }

        const name = (found.isBuiltIn && food.name) || found.name;
        return { food: { ...found, name }, amount: amountOf(found, food) };
      });
      const logged = await diary.log({ foods: wanted, meal, day, time });

      return {
        day: logged.day,
        entries: logged.entries.map((entry) => ({
          ...foodOut(entry),
          already_logged: entry.alreadyLogged,
        })),
      };
    },
  });
}
