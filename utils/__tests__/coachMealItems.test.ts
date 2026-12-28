import {
  favoriteCandidates,
  findSavedMatches,
  loadSavedLibrary,
  partialCandidates,
  savedRow,
} from '@/services/savedItemMatch';

import { reportAiEvent } from '../aiTelemetry';
import type { CoachAIConfig } from '../coachAI';
import type { TrackMealResponse } from '@/utils/coachNutritionTypes';
import { estimateWithSavedItems, savedMealRowsFor } from '../coachMealItems';
import { generateMealStructured } from '../coachMealSteps';
import type { IdentifiedFood } from '../localFoodPhoto';

jest.mock('@/services/savedItemMatch', () => ({
  loadSavedLibrary: jest.fn(),
  favoriteCandidates: jest.fn(() => []),
  findSavedMatches: jest.fn(),
  partialCandidates: jest.fn(() => []),
  savedRow: jest.fn(),
}));

jest.mock('../coachMealSteps', () => ({
  ...jest.requireActual('../coachMealSteps'),
  generateMealStructured: jest.fn(),
}));

jest.mock('../aiTelemetry', () => ({ reportAiEvent: jest.fn() }));

jest.mock('../onDeviceAi', () => ({
  sendOnDeviceMessage: jest.fn(),
  sendOnDeviceStructured: jest.fn(),
}));

jest.mock('../gemini', () => ({ configureBasicGenAI: jest.fn() }));
jest.mock('../handleError', () => ({ handleError: jest.fn() }));

jest.mock('../prompts', () => ({
  ...jest.requireActual('../prompts'),
  withCustomPrompts: jest.fn(async (prompt: string) => prompt),
}));

const GATEWAY = { provider: 'gateway', language: 'en-US' } as unknown as CoachAIConfig;
const ON_DEVICE = { provider: 'on-device', engine: 'apple' } as unknown as CoachAIConfig;

const INPUT = { text: 'oats and milk', images: [] };

const ingredient = (name: string) => ({
  name,
  grams: 50,
  kcal: 100,
  protein: 5,
  carbs: 10,
  fat: 2,
});

const oatsCandidate = { kind: 'food' as const, id: 'oats', names: ['Oats'], favorite: true };
const milkCandidate = { kind: 'food' as const, id: 'milk', names: ['Milk'], favorite: true };

const LIBRARY = { meals: [], favoriteFoods: [] };

const mockGenerate = generateMealStructured as jest.Mock;
const mockLoadLibrary = loadSavedLibrary as jest.Mock;
const mockFindMatches = findSavedMatches as jest.Mock;
const mockSavedRow = savedRow as jest.Mock;
const mockFavorites = favoriteCandidates as jest.Mock;
const mockPartial = partialCandidates as jest.Mock;
const mockReportAiEvent = reportAiEvent as jest.Mock;

beforeEach(() => {
  jest.clearAllMocks();
  mockLoadLibrary.mockResolvedValue(LIBRARY);
  mockFavorites.mockReturnValue([]);
  mockPartial.mockReturnValue([]);
  mockSavedRow.mockImplementation(
    async (candidate: { id: string }, grams: number | undefined, tag: unknown) => ({
      name: `row ${candidate.id}`,
      grams: grams ?? 100,
      kcal: 100,
      protein: 5,
      carbs: 10,
      fat: 2,
      item: tag,
    })
  );
});

describe('estimateWithSavedItems', () => {
  it('estimates the original input alone when no saved library exists', async () => {
    mockLoadLibrary.mockResolvedValue(null);
    const response: TrackMealResponse = {
      meals: [{ mealType: 'lunch', ingredients: [ingredient('Oats')] }],
    };
    const estimate = jest.fn().mockResolvedValue(response);

    const result = await estimateWithSavedItems(GATEWAY, INPUT, estimate);

    expect(estimate).toHaveBeenCalledWith('oats and milk');
    expect(mockGenerate).not.toHaveBeenCalled();
    expect(mockFindMatches).not.toHaveBeenCalled();
    expect(result).toBe(response);
  });

  it('logs every dish from saved entries without an estimate or a match request', async () => {
    mockGenerate.mockResolvedValueOnce({
      items: [
        { name: 'Oats', phrase: '80 g oats', grams: 80, mealType: 'breakfast' },
        { name: 'Milk', phrase: 'a glass of milk', mealType: 'breakfast' },
      ],
    });
    mockFindMatches.mockResolvedValue([oatsCandidate, milkCandidate]);
    const estimate = jest.fn();

    const result = await estimateWithSavedItems(GATEWAY, INPUT, estimate);

    expect(estimate).not.toHaveBeenCalled();
    expect(mockGenerate).toHaveBeenCalledTimes(1);
    expect(result?.meals).toEqual([
      {
        mealType: 'breakfast',
        mealName: 'Oats, Milk',
        ingredients: [
          {
            name: 'row oats',
            grams: 80,
            kcal: 100,
            protein: 5,
            carbs: 10,
            fat: 2,
            item: { index: 0, name: 'Oats', said: true },
          },
          {
            name: 'row milk',
            grams: 100,
            kcal: 100,
            protein: 5,
            carbs: 10,
            fat: 2,
            item: { index: 1, name: 'Milk', said: false },
          },
        ],
      },
    ]);
  });

  it('estimates only the dishes without a saved entry and keeps both', async () => {
    mockGenerate.mockResolvedValueOnce({
      items: [
        { name: 'Oats', phrase: '80 g oats', grams: 80, mealType: 'breakfast' },
        { name: 'Pizza', phrase: 'two slices of pizza', mealType: 'dinner' },
      ],
    });
    mockFindMatches.mockResolvedValue([oatsCandidate, undefined]);
    const estimate = jest.fn().mockResolvedValue({
      meals: [{ mealType: 'snack', mealName: 'Pizza', ingredients: [ingredient('Dough')] }],
    });

    const result = await estimateWithSavedItems(GATEWAY, INPUT, estimate);

    expect(estimate).toHaveBeenCalledTimes(1);
    const prompt = estimate.mock.calls[0][0] as string;
    expect(prompt).toContain('exactly this mealName: Pizza.');
    expect(prompt).toContain('two slices of pizza');
    expect(prompt).not.toContain('Oats');
    expect(prompt).not.toContain('80 g oats');

    expect(result?.meals).toEqual([
      {
        mealType: 'breakfast',
        mealName: 'Oats',
        ingredients: [expect.objectContaining({ name: 'row oats' })],
      },
      {
        mealType: 'dinner',
        mealName: 'Pizza',
        ingredients: [
          {
            ...ingredient('Dough'),
            item: { index: 1, name: 'Pizza', said: false },
          },
        ],
      },
    ]);
  });

  it('lets the model decide on a saved entry that only holds the words of a dish', async () => {
    mockGenerate
      .mockResolvedValueOnce({
        items: [{ name: 'Pizza', phrase: 'a pizza', mealType: 'dinner' }],
      })
      .mockResolvedValueOnce({ matches: [{ item: 1, ref: 1 }] });
    mockFindMatches.mockResolvedValue([undefined]);
    mockPartial.mockReturnValue([
      { kind: 'meal', id: 'homemade', name: 'Homemade pizza', favorite: false },
    ]);
    const estimate = jest.fn();

    const result = await estimateWithSavedItems(GATEWAY, INPUT, estimate);

    expect(mockGenerate.mock.calls[1][1].systemPrompt).toContain('1|Homemade pizza');
    expect(estimate).not.toHaveBeenCalled();
    expect(result?.meals[0].ingredients[0].name).toBe('row homemade');
  });

  it('keeps a matched dish out of the name of dishes the estimate put together', async () => {
    mockGenerate.mockResolvedValueOnce({
      items: [
        { name: 'Oats', phrase: 'oats', mealType: 'lunch' },
        { name: 'Soup', phrase: 'soup', mealType: 'lunch' },
        { name: 'Salad', phrase: 'salad', mealType: 'lunch' },
      ],
    });
    mockFindMatches.mockResolvedValue([oatsCandidate, undefined, undefined]);
    const estimate = jest.fn().mockResolvedValue({
      meals: [{ mealType: 'lunch', mealName: 'Lunch', ingredients: [ingredient('Broth')] }],
    });

    const result = await estimateWithSavedItems(GATEWAY, INPUT, estimate);

    expect(result?.meals.map((meal) => meal.mealName)).toEqual(['Oats, Soup, Salad']);
    expect(result?.meals[0].ingredients.map((row) => row.item?.name)).toEqual([
      'Oats',
      'Soup, Salad',
    ]);
  });

  it('estimates the original input when the dish list reply is unusable', async () => {
    mockGenerate.mockResolvedValueOnce({ items: 'not a list' });
    const response: TrackMealResponse = { meals: [] };
    const estimate = jest.fn().mockResolvedValue(response);

    const result = await estimateWithSavedItems(GATEWAY, INPUT, estimate);

    expect(estimate).toHaveBeenCalledWith('oats and milk');
    expect(mockReportAiEvent).toHaveBeenCalledWith(
      'ai-meal-items-unusable',
      expect.objectContaining({ operation: 'listMealItems' })
    );
    expect(result).toBe(response);
  });

  it('skips the list and match requests on an on-device engine', async () => {
    const response: TrackMealResponse = { meals: [] };
    const estimate = jest.fn().mockResolvedValue(response);

    const result = await estimateWithSavedItems(ON_DEVICE, INPUT, estimate);

    expect(mockGenerate).not.toHaveBeenCalled();
    expect(mockLoadLibrary).not.toHaveBeenCalled();
    expect(mockFindMatches).not.toHaveBeenCalled();
    expect(estimate).toHaveBeenCalledWith('oats and milk');
    expect(result).toBe(response);
  });
});

describe('savedMealRowsFor', () => {
  const foods: IdentifiedFood[] = [
    { name: 'Oats', grams: 80 },
    { name: 'Pizza', grams: 300 },
    { name: 'Milk', grams: 200 },
  ];
  const mealOats = { kind: 'meal' as const, id: 'm1', name: 'Oats', favorite: false };
  const mealMilk = { kind: 'meal' as const, id: 'm3', name: 'Milk', favorite: false };

  it('returns the saved meal matches as rows and leaves the food matches in rest', async () => {
    mockFindMatches.mockResolvedValue([mealOats, oatsCandidate, undefined]);

    const { rows, rest } = await savedMealRowsFor(foods);

    expect(mockSavedRow).toHaveBeenCalledWith(mealOats, 80, {
      index: 0,
      name: 'Oats',
      said: true,
    });
    expect(rows).toEqual([expect.objectContaining({ name: 'row m1' })]);
    expect(rest).toEqual([foods[1], foods[2]]);
  });

  it('leaves a meal match in rest when it cannot be counted in grams', async () => {
    mockFindMatches.mockResolvedValue([mealMilk]);
    mockSavedRow.mockResolvedValueOnce(null);

    const { rows, rest } = await savedMealRowsFor([foods[2]]);

    expect(rows).toEqual([]);
    expect(rest).toEqual([foods[2]]);
  });

  it('returns every food in rest when there is no saved library', async () => {
    mockLoadLibrary.mockResolvedValue(null);

    const { rows, rest } = await savedMealRowsFor(foods);

    expect(rows).toEqual([]);
    expect(rest).toEqual(foods);
    expect(mockFindMatches).not.toHaveBeenCalled();
  });
});
