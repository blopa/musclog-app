import { render, screen } from '@testing-library/react';

import { FoodItemCard } from '@/components/cards/FoodItemCard';
import { MealGroupCard } from '@/components/cards/MealGroupCard';
import { useTheme } from '@/hooks/useTheme';
import { resolveTheme } from '@/theme';

jest.mock('@/lang/lang', () => ({
  __esModule: true,
  default: { t: (key: string) => key, language: 'en-US' },
}));
jest.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
jest.mock('@/hooks/useTheme', () => ({ useTheme: jest.fn() }));
jest.mock('@/hooks/useSettings', () => ({ useSettings: () => ({ units: 'metric' }) }));
jest.mock('@/hooks/useEnergyUnit', () => ({
  useEnergyUnit: () => ({ toDisplay: (value: number) => value, unitLabel: 'kcal' }),
}));
jest.mock('@/hooks/useFormatAppNumber', () => ({
  useFormatAppNumber: () => ({
    formatInteger: (value: number) => String(value),
    formatRoundedDecimal: (value: number) => String(value),
  }),
}));
jest.mock('@/hooks/useIntakeMask', () => ({
  useIntakeMask: () => ({ mask: (value: string) => value, blur: undefined }),
}));
jest.mock('@/components/skin/PlatedFact', () => ({
  PlatedFact: ({ tone, value }: { tone: string; value: string }) => (
    <span data-testid={`fact-${tone}`}>{value}</span>
  ),
}));
jest.mock('@/components/nutrition/MealMacroIcon', () => ({ MealMacroIcon: () => null }));
jest.mock('@/components/theme/ChevronIndicator', () => ({ ChevronIndicator: () => null }));
jest.mock('@/components/theme/MenuButton', () => ({ MenuButton: () => null }));
jest.mock('@/components/ZoomableThumbnail', () => ({ ZoomableThumbnail: () => null }));
jest.mock('@/components/cards/GenericCard', () => ({
  GenericCard: ({ children }: { children: unknown }) => <div>{children as never}</div>,
}));
jest.mock('@/components/cards/CardSelectionCheck', () => ({ CardSelectionCheck: () => null }));

const food = { name: 'Oats', calories: 300, portion: 80, protein: 10, carbs: 50, fat: 5 };
const group = { name: 'Lunch bowl', calories: 640, protein: 40, carbs: 70, fat: 20 };
const tones = () =>
  screen.queryAllByTestId(/^fact-/).map((node) => node.getAttribute('data-testid'));

describe('food rows in the plated style', () => {
  it('draws every figure of a food as a plated fact', () => {
    jest.mocked(useTheme).mockReturnValue(resolveTheme('kinetic-scope', { isPlated: true }));
    render(<FoodItemCard {...food} />);

    expect(tones()).toEqual([
      'fact-paper',
      'fact-yellow',
      'fact-lilac',
      'fact-primary',
      'fact-yellow',
    ]);
  });

  it('draws every figure of a grouped meal as a plated fact', () => {
    jest.mocked(useTheme).mockReturnValue(resolveTheme('kinetic-scope', { isPlated: true }));
    render(<MealGroupCard {...group} />);

    expect(tones()).toEqual(['fact-yellow', 'fact-lilac', 'fact-primary', 'fact-yellow']);
  });

  it('keeps plain figures in the flat style', () => {
    jest.mocked(useTheme).mockReturnValue(resolveTheme('kinetic-scope', { isPlated: false }));
    render(<FoodItemCard {...food} />);

    expect(tones()).toEqual([]);
  });
});
