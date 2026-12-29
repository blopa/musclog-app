/**
 * @jest-environment jsdom
 */
import { render } from '@testing-library/react';

import { ChatMealCard } from '@/components/cards/ChatMealCard';
import { FoodItemCard } from '@/components/cards/FoodItemCard';
import { FoodSearchItemCard } from '@/components/cards/FoodSearchItemCard';
import { MealGroupCard } from '@/components/cards/MealGroupCard';
import { MealItemCard } from '@/components/cards/MealItemCard';
import { SameAsYesterdayCard } from '@/components/cards/SameAsYesterdayCard';
import { FoodResultCard } from '@/components/nutrition/mealPicker/FoodResultCard';

const mockSettings = { intuitiveEatingMode: false, units: 'metric' };

jest.mock('@/hooks/useSettings', () => ({ useSettings: () => mockSettings }));
jest.mock('@/lang/lang', () => ({
  __esModule: true,
  default: { t: (key: string) => key, language: 'en-US' },
}));
jest.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, values?: Record<string, unknown>) => `${key} ${JSON.stringify(values ?? {})}`,
  }),
}));
jest.mock('@/hooks/useTheme', () => ({
  useTheme: () => require('@/theme').darkTheme,
}));
jest.mock('@/hooks/useEnergyUnit', () => ({
  useEnergyUnit: () => ({
    formatEnergy: (value: number) => String(Math.round(value)),
    toDisplay: (value: number) => value,
    unitLabel: 'kcal',
  }),
}));
jest.mock('@/hooks/useFormatAppNumber', () => ({
  useFormatAppNumber: () => ({
    formatInteger: (value: number) => String(Math.round(value)),
    formatRoundedDecimal: (value: number) => String(Math.round(value * 100) / 100),
  }),
}));
jest.mock('@/context/CoachPersonaContext', () => ({
  useCoachPersona: () => ({ avatarSource: { uri: 'avatar' }, displayName: 'Loggy' }),
}));
jest.mock('platework/src/hooks/useIsCramped', () => ({ useIsCramped: () => false }));
jest.mock('@/hooks/useImageFailed', () => ({ useImageFailed: () => false }));
jest.mock('platework/src/hooks/useMeasuredWidth', () => ({
  useMeasuredWidth: () => ({ onLayout: () => undefined, width: 360 }),
}));
jest.mock('@/components/nutrition/MealMacroIcon', () => ({
  MealMacroIcon: () => null,
}));
jest.mock('@/components/ZoomableThumbnail', () => ({
  ZoomableThumbnail: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
}));
jest.mock('@/components/nutrition/FoodAmountInput', () => ({
  FoodAmountInput: () => null,
}));
jest.mock('platework/src/skin/SkinBox', () => ({
  SkinBox: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
  SkinPressable: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
  useSkinInk: () => undefined,
}));
jest.mock('platework/src/components/Button', () => ({
  Button: ({ label }: { label: string }) => <button>{label}</button>,
}));
jest.mock('platework/src/components/MenuButton', () => ({
  MenuButton: () => <button />,
}));
jest.mock('platework/src/components/HeaderMenuButton', () => ({
  HeaderMenuButton: () => <button />,
}));
jest.mock('platework/src/components/IconButton', () => ({
  IconButton: () => <button />,
}));
jest.mock('platework/src/components/ChevronIndicator', () => ({
  ChevronIndicator: () => null,
}));
jest.mock('@/components/cards/CardSelectionCheck', () => ({
  CardSelectionCheck: () => null,
}));
jest.mock('platework/src/components/GenericCard', () => ({
  GenericCard: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
}));
jest.mock('platework/src/utils/decorativeSvgProps', () => ({
  DECORATIVE_SVG_PROPS: { 'aria-hidden': true },
}));
jest.mock('platework/src/skin/PlatedBandCard', () => ({
  PlatedBandCard: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
}));
jest.mock('platework/src/skin/SkinSurface', () => ({
  SkinSurface: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
}));
jest.mock('platework/src/skin/PlatedOptionRow', () => ({
  PlatedOptionTile: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
}));
jest.mock('platework/src/skin/PlatedResultRow', () => ({
  PlatedResultRow: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
}));
jest.mock('lucide-react-native', () => {
  const icon = () => () => null;

  return {
    Bookmark: icon(),
    Check: icon(),
    ChevronRight: icon(),
    Droplet: icon(),
    Flame: icon(),
    History: icon(),
    LucideScale: icon(),
    Plus: icon(),
    Wheat: icon(),
    Zap: icon(),
  };
});

const SENTINELS = ['4137', '211', '53', '67'];

const macros = { calories: 4137, protein: 211, carbs: 53, fat: 67 };

const cases = [
  {
    name: 'FoodItemCard',
    renderCard: () => (
      <FoodItemCard
        name="Oats"
        calories={macros.calories}
        protein={macros.protein}
        carbs={macros.carbs}
        fat={macros.fat}
        portion={80}
      />
    ),
  },
  {
    name: 'MealGroupCard',
    renderCard: () => (
      <MealGroupCard
        name="Lunch bowl"
        calories={macros.calories}
        protein={macros.protein}
        carbs={macros.carbs}
        fat={macros.fat}
      />
    ),
  },
  {
    name: 'FoodSearchItemCard',
    renderCard: () => (
      <FoodSearchItemCard
        food={
          {
            name: 'Oats',
            brand: 'Acme',
            description: '4137 kcal per 100 g',
            calories: macros.calories,
            protein: macros.protein,
            carbs: macros.carbs,
            fat: macros.fat,
          } as never
        }
        onAddPress={jest.fn()}
      />
    ),
  },
  {
    name: 'MealItemCard',
    renderCard: () => (
      <MealItemCard
        title="Chicken rice"
        tags={[]}
        calories={macros.calories}
        macroGrams={{ protein: macros.protein, carbs: macros.carbs, fat: macros.fat }}
        onMenuPress={jest.fn()}
      />
    ),
  },
  {
    name: 'SameAsYesterdayCard',
    renderCard: () => (
      <SameAsYesterdayCard
        mealLabel="Lunch"
        onAddAllPress={jest.fn()}
        yesterdayMealData={
          {
            logs: [],
            totalCalories: macros.calories,
            totalProtein: macros.protein,
            totalCarbs: macros.carbs,
            totalFat: macros.fat,
            items: [{ name: 'Oats', calories: macros.calories }],
          } as never
        }
      />
    ),
  },
  {
    name: 'ChatMealCard',
    renderCard: () => (
      <ChatMealCard
        meals={[
          {
            calories: macros.calories,
            protein: macros.protein,
            carbs: macros.carbs,
            fats: macros.fat,
            mealType: 'lunch',
            wasTracked: false,
          } as never,
        ]}
        onViewDetails={jest.fn()}
      />
    ),
  },
  {
    name: 'FoodResultCard',
    renderCard: () => (
      <FoodResultCard
        food={
          {
            name: 'Oats',
            calories: macros.calories,
            protein: macros.protein,
            carbs: macros.carbs,
            fat: macros.fat,
            resolvedNutritionBasis: 'per_100g',
            gramsPerMl: undefined,
            getNutrientsForAmount: () => ({
              calories: macros.calories,
              protein: macros.protein,
              carbs: macros.carbs,
              fat: macros.fat,
            }),
            getNutrientsForServingCount: () => ({
              calories: macros.calories,
              protein: macros.protein,
              carbs: macros.carbs,
              fat: macros.fat,
            }),
          } as never
        }
        isSelected={false}
        value={{ amount: 100 } as never}
        onToggle={jest.fn()}
        onValueChange={jest.fn()}
      />
    ),
  },
];

describe.each(cases)('$name intuitive eating mode', ({ renderCard }) => {
  afterEach(() => {
    mockSettings.intuitiveEatingMode = false;
  });

  it('shows every calorie and macro number when the mode is off', () => {
    mockSettings.intuitiveEatingMode = false;
    const { container } = render(renderCard());

    for (const sentinel of SENTINELS) {
      expect(container.textContent).toContain(sentinel);
    }
  });

  it('renders no calorie or macro number when the mode is on', () => {
    mockSettings.intuitiveEatingMode = true;
    const { container } = render(renderCard());

    for (const sentinel of SENTINELS) {
      expect(container.textContent).not.toContain(sentinel);
    }
  });
});

describe('FoodSearchItemCard in intuitive eating mode', () => {
  afterEach(() => {
    mockSettings.intuitiveEatingMode = false;
  });

  it('shows the brand instead of the calorie description', () => {
    mockSettings.intuitiveEatingMode = true;
    const { container } = render(
      <FoodSearchItemCard
        food={
          {
            name: 'Oats',
            brand: 'Acme',
            description: '4137 kcal per 100 g',
            calories: macros.calories,
            protein: macros.protein,
            carbs: macros.carbs,
            fat: macros.fat,
          } as never
        }
        onAddPress={jest.fn()}
      />
    );

    expect(container.textContent).toContain('Acme');
    expect(container.textContent).not.toContain('4137 kcal per 100 g');
  });

  it('shows an origin or group label instead of a blank subtitle when brand is absent', () => {
    mockSettings.intuitiveEatingMode = true;
    const { container, rerender } = render(
      <FoodSearchItemCard
        food={
          {
            name: 'Oats',
            description: '4137 kcal per 100 g',
            calories: macros.calories,
            protein: macros.protein,
            carbs: macros.carbs,
            fat: macros.fat,
            source: 'local',
            originSource: 'foundation',
          } as never
        }
        onAddPress={jest.fn()}
      />
    );

    expect(container.textContent).toContain('foodSearch.builtInFoodLabel');
    expect(container.textContent).not.toContain('4137');

    rerender(
      <FoodSearchItemCard
        food={
          {
            name: 'Milk',
            description: 'Dairy and Egg Products • 4137 kcal per 100 g',
            calories: macros.calories,
            protein: macros.protein,
            carbs: macros.carbs,
            fat: macros.fat,
            source: 'cnf',
            category: 'Dairy and Egg Products',
          } as never
        }
        onAddPress={jest.fn()}
      />
    );

    expect(container.textContent).toContain('Dairy and Egg Products');
    expect(container.textContent).not.toContain('4137');
  });
});

describe('SameAsYesterdayCard fractional macros', () => {
  afterEach(() => {
    mockSettings.intuitiveEatingMode = false;
  });

  it('rounds fractional macro totals to 1 decimal place before masking', () => {
    const { container } = render(
      <SameAsYesterdayCard
        mealLabel="Lunch"
        onAddAllPress={jest.fn()}
        yesterdayMealData={
          {
            logs: [],
            totalCalories: 500,
            totalProtein: 21.349,
            totalCarbs: 53.666,
            totalFat: 12.111,
            items: [{ name: 'Oats', calories: 500 }],
          } as never
        }
      />
    );

    expect(container.textContent).not.toContain('21.349');
    expect(container.textContent).not.toContain('53.666');
    expect(container.textContent).not.toContain('12.111');
  });
});

describe('FoodResultCard fallback name', () => {
  afterEach(() => {
    mockSettings.intuitiveEatingMode = false;
  });

  it('falls back to unknownFood when food.name is undefined and masks calories', () => {
    mockSettings.intuitiveEatingMode = true;
    const { container } = render(
      <FoodResultCard
        food={
          {
            name: undefined,
            calories: macros.calories,
            protein: macros.protein,
            carbs: macros.carbs,
            fat: macros.fat,
            resolvedNutritionBasis: 'per_100g',
            gramsPerMl: undefined,
            getNutrientsForAmount: () => macros,
            getNutrientsForServingCount: () => macros,
          } as never
        }
        isSelected={false}
        value={{ amount: 100 } as never}
        onToggle={jest.fn()}
        onValueChange={jest.fn()}
      />
    );

    expect(container.textContent).toContain('food.unknownFood');
    expect(container.textContent).toContain('0 kcal');
    expect(container.textContent).not.toContain('4137');
  });
});
