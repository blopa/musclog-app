import { render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';

import { FoodSearchItemCard } from '@/components/cards/FoodSearchItemCard';
import { useTheme } from '@/hooks/useTheme';
import { THEMES } from '@/theme';

jest.mock('@/hooks/useTheme', () => ({ useTheme: jest.fn() }));

const mockSettings = { intuitiveEatingMode: false };
jest.mock('@/hooks/useSettings', () => ({ useSettings: () => mockSettings }));

jest.mock('@/hooks/useFormatAppNumber', () => ({
  useFormatAppNumber: () => ({ formatRoundedDecimal: (value: number) => String(value) }),
}));

jest.mock('@/components/nutrition/MealMacroIcon', () => ({
  MealMacroIcon: () => require('react').createElement('span'),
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

jest.mock('lucide-react-native', () => ({
  Plus: () => require('react').createElement('span', { 'data-icon': 'plus' }),
}));

const useThemeMock = useTheme as jest.Mock;

const DESCRIPTION_WITH_CALORIES = 'Acme • 250 ккал • per 100 g';

const baseFood = {
  id: 'food-1',
  name: 'Oats',
  description: DESCRIPTION_WITH_CALORIES,
  protein: 13,
  carbs: 60,
  fat: 7,
  calories: 370,
  source: 'usda',
  imageUrl: undefined as string | undefined,
};

function renderCard(food: Record<string, unknown>) {
  return render(
    <FoodSearchItemCard food={{ ...baseFood, ...food } as never} onAddPress={jest.fn()} />
  );
}

describe('FoodSearchItemCard subtitle with intake hidden', () => {
  beforeEach(() => {
    useThemeMock.mockReturnValue(THEMES['kinetic-depth']);
    mockSettings.intuitiveEatingMode = true;
  });

  afterEach(() => {
    mockSettings.intuitiveEatingMode = false;
  });

  it('shows the brand when there is one', () => {
    renderCard({ brand: '  Quaker  ', category: 'Branded', originSource: 'local' });

    expect(screen.getByText('Quaker')).toBeTruthy();
    expect(screen.queryByText(DESCRIPTION_WITH_CALORIES)).toBeNull();
  });

  it('shows the provider category when there is no brand', () => {
    renderCard({ brand: undefined, category: 'Oat Flakes', originSource: 'usda' });

    expect(screen.getByText('Oat Flakes')).toBeTruthy();
    expect(screen.queryByText(DESCRIPTION_WITH_CALORIES)).toBeNull();
  });

  it('treats a whitespace-only brand as no brand and falls back to the category', () => {
    renderCard({ brand: '   ', category: 'Oat Flakes', originSource: 'usda' });

    expect(screen.getByText('Oat Flakes')).toBeTruthy();
  });

  it('shows the imported origin label when there is neither brand nor category', () => {
    renderCard({ brand: undefined, category: undefined, originSource: 'usda' });

    expect(screen.getByText('Imported food')).toBeTruthy();
    expect(screen.queryByText(DESCRIPTION_WITH_CALORIES)).toBeNull();
  });

  it('shows the built-in origin label for a saved foundation food', () => {
    renderCard({ source: 'local', originSource: 'foundation' });

    expect(screen.getByText('Built-in food')).toBeTruthy();
  });

  it('shows the custom origin label for a food saved on the phone with no origin', () => {
    renderCard({
      source: 'local',
      originSource: undefined,
      description: DESCRIPTION_WITH_CALORIES,
    });

    expect(screen.getByText('Custom food')).toBeTruthy();
    expect(screen.queryByText(DESCRIPTION_WITH_CALORIES)).toBeNull();
  });

  it('falls back to the source when originSource is not set', () => {
    renderCard({ source: 'openfood', originSource: undefined, category: undefined });

    expect(screen.getByText('Imported food')).toBeTruthy();
  });
});

describe('FoodSearchItemCard subtitle with intake visible', () => {
  beforeEach(() => {
    useThemeMock.mockReturnValue(THEMES['kinetic-depth']);
    mockSettings.intuitiveEatingMode = false;
  });

  it('shows the description, calories included', () => {
    renderCard({ brand: 'Quaker', category: 'Oat Flakes', originSource: 'usda' });

    expect(screen.getByText(DESCRIPTION_WITH_CALORIES)).toBeTruthy();
    expect(screen.queryByText('Quaker')).toBeNull();
  });
});
