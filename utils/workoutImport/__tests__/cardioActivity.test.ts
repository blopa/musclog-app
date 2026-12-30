import { cardioActivityFor } from '@/utils/workoutImport/rows';

describe('cardioActivityFor', () => {
  it.each([
    ['Spaziergang', 'walk'],
    ['Прогулка', 'walk'],
    ['Course à pied', 'run'],
    ['Koşu', 'run'],
    ['Marche du fermier', null],
    ['Affondi in camminata', null],
  ])('reads %s', (name, activity) => {
    expect(cardioActivityFor(name)).toBe(activity);
  });
});
