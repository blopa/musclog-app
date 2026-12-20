import fs from 'node:fs';
import path from 'node:path';

import { z } from 'zod';

import {
  buildMealPlanPrompt,
  encodeMealPlanDeepLink,
  MAX_MEAL_PLAN_BYTES,
  type MealPlanV1,
  mealPlanAssistantUrl,
  MealPlanParseError,
  mealPlanV1Schema,
  parseMealPlanDeepLinkPayload,
  parseMealPlanJson,
} from '@/utils/mealPlanExchange';
import { buildMealPlanPublicResources } from '@/utils/mealPlanPublicResources';

function readFixture(file: string) {
  return fs.readFileSync(path.join(process.cwd(), 'public/schemas/meal-plan', file), 'utf8');
}

const example = readFixture('v1.example.json');
const fixture = () => JSON.parse(example) as MealPlanV1;

describe('meal plan exchange', () => {
  test('public JSON Schema matches the validator and its example imports', () => {
    const { $id, title, description, ...schema } = JSON.parse(readFixture('v1.json'));
    expect($id).toBe('https://musclog.app/schemas/meal-plan/v1.json');
    expect(title).toBe('Musclog meal plan v1');
    expect(description).toMatch(/per 100 grams/);
    expect(schema).toEqual(z.toJSONSchema(mealPlanV1Schema));
    expect(parseMealPlanJson(example)).toEqual(fixture());
    for (const resource of buildMealPlanPublicResources()) {
      expect(readFixture(path.basename(resource.path))).toBe(resource.content);
    }
  });

  test('recovers the exact JSON from assistant message or a fragment-only link', () => {
    const plan = fixture();
    plan.name = 'Snack (é)!';
    const url = encodeMealPlanDeepLink(plan);
    expect(url).toMatch('https://musclog.app/open#meal-plan=');
    expect(url).toContain('%28%C3%A9%29%21');
    expect(parseMealPlanDeepLinkPayload(JSON.stringify(plan))).toEqual(plan);
    expect(parseMealPlanJson('[Open in Musclog](' + url + ')')).toEqual(plan);
    const fence = String.fromCharCode(96).repeat(3);
    const fallback = ['Here is the draft:', fence + 'json', JSON.stringify(plan), fence].join('\n');
    expect(parseMealPlanJson(fallback)).toEqual(plan);
  });

  test('validates provider IDs, quantities, macros and the plan graph before resolving anything', () => {
    const plan = fixture();
    plan.recipes[0].ingredients[1].externalId = 'https://outside.test/food';
    expect(() => parseMealPlanJson(JSON.stringify(plan))).toThrow(MealPlanParseError);
    const orphan = fixture();
    orphan.meals[0].recipeId = 'missing';
    expect(() => parseMealPlanJson(JSON.stringify(orphan))).toThrow(MealPlanParseError);
    const duplicate = fixture();
    duplicate.meals.push(duplicate.meals[0]);
    expect(() => parseMealPlanJson(JSON.stringify(duplicate))).toThrow(MealPlanParseError);
    const negative = fixture();
    negative.recipes[0].ingredients[1].grams = -1;
    expect(() => parseMealPlanJson(JSON.stringify(negative))).toThrow(MealPlanParseError);
    const implausible = fixture();
    implausible.recipes[0].ingredients[0].nutritionPer100g.fiber = 91;
    expect(() => parseMealPlanJson(JSON.stringify(implausible))).toThrow(MealPlanParseError);
    const unexpected = { ...fixture(), consumed: true };
    expect(() => parseMealPlanJson(JSON.stringify(unexpected))).toThrow(MealPlanParseError);
  });

  test('bounds UTF-8 data and omits overlong links, preserving the file path', () => {
    expect(() => parseMealPlanJson('é'.repeat(MAX_MEAL_PLAN_BYTES * 3))).toThrow('too-large');
    expect(() => parseMealPlanDeepLinkPayload('é'.repeat(MAX_MEAL_PLAN_BYTES))).toThrow(
      'too-large'
    );
    const long = fixture();
    long.recipes[0].instructions = '🥣'.repeat(700);
    expect(encodeMealPlanDeepLink(long)).toBeNull();
    expect(parseMealPlanJson(JSON.stringify(long))).toEqual(long);
  });

  test('prompts for preferences and source verification, supports both assistant URLs', () => {
    const prompt = buildMealPlanPrompt('pt-BR');
    expect(prompt).toContain('pt-BR');
    expect(prompt).toContain('favorite foods, exclusions/allergies');
    expect(prompt).toContain('Keep source as "usda"');
    expect(prompt).toContain('exact barcode');
    expect(prompt).toContain('externalId');
    expect(prompt).toContain('never logs intake');
    const claude = mealPlanAssistantUrl('claude', prompt);
    const chatgpt = mealPlanAssistantUrl('chatgpt', prompt);
    expect(claude.url).toMatch(/^https:\/\/claude.ai\/new/);
    expect(chatgpt.url).toMatch(/^https:\/\/chatgpt.com\//);
  });
});
