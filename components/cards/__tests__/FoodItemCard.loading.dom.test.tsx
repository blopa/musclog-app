import { render } from '@testing-library/react';

import { FoodItemCard } from '@/components/cards/FoodItemCard';
import { useTheme } from '@/hooks/useTheme';
import { THEMES } from '@/theme';

jest.mock('@/lang/lang', () => ({
  __esModule: true,
  default: { t: (key: string) => key, language: 'en-US' },
}));
jest.mock('lucide-react-native', () => ({
  ChevronRight: () => null,
  Droplet: () => null,
  Flame: () => null,
  LucideScale: () => null,
  Wheat: () => null,
  Zap: () => null,
}));
jest.mock('@/hooks/useTheme', () => ({ useTheme: jest.fn() }));
jest.mock('@/components/nutrition/MealMacroIcon', () => ({
  MealMacroIcon: ({ macros }: { macros: Record<string, number> }) => (
    <span data-testid="macro-icon">{JSON.stringify(macros)}</span>
  ),
}));
jest.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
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
jest.mock('platework/src/hooks/useIsCramped', () => ({ useIsCramped: jest.fn(() => false) }));
jest.mock('platework/src/components/ChevronIndicator', () => ({
  ChevronIndicator: () => <span data-testid="food-item-chevron" />,
}));
jest.mock('platework/src/components/MenuButton', () => ({
  MenuButton: ({ testID }: { testID?: string }) => <button data-testid={testID} />,
}));
jest.mock('@/components/ZoomableThumbnail', () => ({
  ZoomableThumbnail: ({ children }: { children: unknown }) => <div>{children as never}</div>,
}));
jest.mock('platework/src/components/GenericCard', () => ({
  GenericCard: ({ children }: { children: unknown }) => <div>{children as never}</div>,
}));
jest.mock('@/components/cards/CardSelectionCheck', () => ({
  CardSelectionCheck: () => null,
}));

const baseProps = {
  name: 'Oats',
  calories: 300,
  portion: 80,
  protein: 10,
  carbs: 50,
  fat: 5,
};

describe('FoodItemCard loading', () => {
  beforeEach(() => {
    jest.mocked(useTheme).mockReturnValue(THEMES['kinetic-depth']);
  });

  it('is hidden from assistive tech as a whole', () => {
    const { container } = render(<FoodItemCard {...baseProps} isLoading />);
    const root = container.firstChild as HTMLElement;

    expect(root.getAttribute('aria-hidden')).toBe('true');
  });

  it('draws no menu button even when onMorePress is passed', () => {
    const { queryByTestId } = render(
      <FoodItemCard {...baseProps} isLoading onMorePress={jest.fn()} />
    );

    expect(queryByTestId('food-item-menu')).toBeNull();
  });

  it('draws no image even when an image source is passed', () => {
    const { container } = render(<FoodItemCard {...baseProps} isLoading image={{ uri: 'x' }} />);

    expect(container.querySelector('img')).toBeNull();
  });

  it('puts the name inside its own hidden bar, not only inside the card', () => {
    const { container, getByText } = render(<FoodItemCard {...baseProps} isLoading />);
    const card = container.firstChild as HTMLElement;
    const bar = getByText('Oats').closest('[aria-hidden="true"]');

    expect(bar).not.toBeNull();
    expect(bar).not.toBe(card);
  });

  it('is not hidden and shows the name when not loading', () => {
    const { container, getByText, queryByTestId } = render(
      <FoodItemCard {...baseProps} onMorePress={jest.fn()} />
    );

    expect((container.firstChild as HTMLElement).getAttribute('aria-hidden')).toBeNull();
    expect(getByText('Oats')).toBeTruthy();
    expect(queryByTestId('food-item-menu')).not.toBeNull();
  });
});

describe('FoodItemCard arrow', () => {
  beforeEach(() => {
    jest.mocked(useTheme).mockReturnValue(THEMES['kinetic-depth']);
  });

  it('points onward when the card opens something', () => {
    const { queryByTestId } = render(<FoodItemCard {...baseProps} onPress={jest.fn()} />);

    expect(queryByTestId('food-item-chevron')).not.toBeNull();
  });

  it('is left out of a card that opens nothing', () => {
    const { queryByTestId } = render(<FoodItemCard {...baseProps} />);

    expect(queryByTestId('food-item-chevron')).toBeNull();
  });

  it.each([
    ['a menu button', { onMorePress: jest.fn() }],
    ['a selection check', { selectionMode: true }],
    ['a loading placeholder', { isLoading: true }],
  ])('gives the arrow up to %s', (_label, props) => {
    const { queryByTestId } = render(
      <FoodItemCard {...baseProps} onPress={jest.fn()} {...props} />
    );

    expect(queryByTestId('food-item-chevron')).toBeNull();
  });
});

describe('FoodItemCard thumbnail', () => {
  beforeEach(() => {
    jest.mocked(useTheme).mockReturnValue(THEMES['kinetic-depth']);
  });

  it('draws the macro sticker from all four macros when the food has no photo', () => {
    const { getByTestId } = render(<FoodItemCard {...baseProps} fiber={8} />);

    expect(JSON.parse(getByTestId('macro-icon').textContent ?? '')).toEqual({
      protein: 10,
      carbs: 50,
      fat: 5,
      fiber: 8,
    });
  });

  it('draws the photo instead of the sticker when the food has one', () => {
    const { queryByTestId } = render(<FoodItemCard {...baseProps} image={{ uri: 'x' }} />);

    expect(queryByTestId('macro-icon')).toBeNull();
  });
});
