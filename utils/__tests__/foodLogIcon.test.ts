import { pickFoodLogIcon } from '@/utils/foodLogIcon';

describe('pickFoodLogIcon', () => {
  it.each([
    ['Boiled Egg', 'egg'],
    ['Margherita Pizza', 'local-pizza'],
    ['Protein bar', 'fitness-center'],
    ['Chocolate SHAKE', 'fitness-center'],
    ['Whey isolate', 'fitness-center'],
    ['Greek yogurt', 'restaurant-menu'],
    ['Mixed Berry', 'restaurant-menu'],
    ['Rice', 'restaurant'],
  ])('maps %s to %s', (name, icon) => {
    expect(pickFoodLogIcon(name)).toBe(icon);
  });
});
