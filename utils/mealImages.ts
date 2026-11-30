export type MealImage = { base64: string; mimeType: string };

export const MAX_MEAL_IMAGES = 5;

export function toMealImage(dataUrlOrBase64: string): MealImage {
  const base64 = dataUrlOrBase64.replace(/^data:image\/\w+;base64,/, '');
  const mimeType = dataUrlOrBase64.startsWith('data:image/png') ? 'image/png' : 'image/jpeg';

  return { base64, mimeType };
}

export function toMealImages(input: string | readonly string[]): MealImage[] {
  const list = typeof input === 'string' ? [input] : input;

  return list.filter((item) => item.trim() !== '').map(toMealImage);
}
