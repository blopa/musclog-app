export type FoodLogIcon =
  'restaurant' | 'egg' | 'local-pizza' | 'fitness-center' | 'restaurant-menu';

export function pickFoodLogIcon(name: string): FoodLogIcon {
  const lower = name.toLowerCase();

  if (lower.includes('egg')) {
    return 'egg';
  }

  if (lower.includes('pizza')) {
    return 'local-pizza';
  }

  if (lower.includes('protein') || lower.includes('shake') || lower.includes('whey')) {
    return 'fitness-center';
  }

  if (lower.includes('yogurt') || lower.includes('berry')) {
    return 'restaurant-menu';
  }

  return 'restaurant';
}
