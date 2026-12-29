import { act, fireEvent, render, screen } from '@testing-library/react';
import ImageLoader from 'react-native-web/dist/cjs/modules/ImageLoader';
import type { ReactNode } from 'react';

import { FoodSearchItemCard } from '@/components/cards/FoodSearchItemCard';
import { useTheme } from '@/hooks/useTheme';
import { THEMES } from '@/theme';

jest.mock('@/hooks/useTheme', () => ({ useTheme: jest.fn() }));

jest.mock('@/hooks/useSettings', () => ({ useSettings: () => ({ intuitiveEatingMode: false }) }));

jest.mock('@/hooks/useFormatAppNumber', () => ({
  useFormatAppNumber: () => ({ formatRoundedDecimal: (value: number) => String(value) }),
}));

jest.mock('react-native-web/dist/cjs/modules/ImageLoader', () => ({
  __esModule: true,
  default: {
    abort: jest.fn(),
    getSize: jest.fn(),
    has: jest.fn(() => false),
    load: jest.fn(),
    prefetch: jest.fn(),
    queryCache: jest.fn(),
  },
}));

jest.mock('@/components/nutrition/MealMacroIcon', () => ({
  MealMacroIcon: ({ macros }: { macros: { carbs: number } }) =>
    require('react').createElement('span', { 'data-macro-icon': macros.carbs }),
}));

jest.mock('platework/src/utils/decorativeSvgProps', () => ({
  DECORATIVE_SVG_PROPS: { 'aria-hidden': true },
}));

jest.mock('react-native-svg', () => {
  const host =
    (tag: string) =>
    ({ children, ...props }: { children?: ReactNode } & Record<string, unknown>) =>
      require('react').createElement(tag, props, children);

  return {
    __esModule: true,
    default: host('svg'),
    Circle: host('circle'),
    G: host('g'),
    Path: host('path'),
    Polygon: host('polygon'),
    Rect: host('rect'),
  };
});

jest.mock('lucide-react-native', () => {
  const icon = (name: string) => () =>
    require('react').createElement('span', { 'data-icon': name });

  return {
    Plus: icon('plus'),
  };
});

const useThemeMock = useTheme as jest.Mock;

const baseFood = {
  name: 'Oats',
  description: 'Rolled oats',
  protein: 13,
  carbs: 60,
  fat: 7,
  calories: 370,
  imageUrl: undefined as string | undefined,
};

function renderCard(food: Partial<typeof baseFood> = {}, onAddPress = jest.fn(), index = 0) {
  render(
    <FoodSearchItemCard
      food={{ ...baseFood, ...food } as never}
      onAddPress={onAddPress}
      index={index}
    />
  );
  return onAddPress;
}

describe('FoodSearchItemCard skin', () => {
  it.each([
    ['flat', THEMES['kinetic-depth']],
    ['retro', THEMES['kinetic-retro']],
  ])('shows the name and calls onAddPress from the add button on the %s skin', (_label, theme) => {
    useThemeMock.mockReturnValue(theme);
    const onAddPress = renderCard();

    expect(screen.getByText('Oats')).toBeTruthy();
    fireEvent.click(screen.getByLabelText('Add'));
    expect(onAddPress).toHaveBeenCalled();
  });

  it.each([
    ['flat', THEMES['kinetic-depth']],
    ['retro', THEMES['kinetic-retro']],
  ])('replaces a failed photo with the macro sticker on the %s skin', (_label, theme) => {
    useThemeMock.mockReturnValue(theme);
    const { container } = render(
      <FoodSearchItemCard
        food={{ ...baseFood, imageUrl: 'https://example.com/oats.jpg' } as never}
        onAddPress={jest.fn()}
      />
    );

    expect(container.querySelector('img')).not.toBeNull();
    const loadMock = ImageLoader.load as unknown as jest.Mock;
    const onLoadError = loadMock.mock.calls[loadMock.mock.calls.length - 1][2] as () => void;
    act(() => onLoadError());

    expect(container.querySelector('img')).toBeNull();
    expect(container.querySelector('[data-macro-icon="60"]')).not.toBeNull();
  });

  it('draws no plate on the flat skin and renders the retro plated row at index 3', () => {
    useThemeMock.mockReturnValue(THEMES['kinetic-depth']);
    const flat = render(<FoodSearchItemCard food={baseFood as never} onAddPress={jest.fn()} />);
    expect(flat.container.querySelector('svg')).toBeNull();
    flat.unmount();

    useThemeMock.mockReturnValue(THEMES['kinetic-retro']);
    renderCard({}, jest.fn(), 3);
    expect(screen.getByText('Oats')).toBeTruthy();
    expect(screen.getByLabelText('Add')).toBeTruthy();
  });
});
