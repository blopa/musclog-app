/**
 * @jest-environment jsdom
 */

import { render } from '@testing-library/react';
import { createElement as mockCreateElement } from 'react';

import { MealSectionHeader } from '@/components/MealSection';

jest.mock('react-i18next', () => ({
  initReactI18next: { type: '3rdParty', init: () => {} },
  Trans: () => null,
  useTranslation: () => ({
    t: (key: string, options?: { label?: string; value?: string }) => {
      if (key === 'common.labelColonValue') {
        return `${options?.label}: ${options?.value}`;
      }
      if (key === 'common.weightFormatG') {
        return `${options?.value} g`;
      }
      return key;
    },
  }),
}));

jest.mock('react-native', () => ({
  Appearance: {
    getColorScheme: () => 'light',
    addChangeListener: () => ({ remove: () => {} }),
  },
  Text: ({ children }: { children?: unknown }) =>
    mockCreateElement('span', null, children as never),
  View: ({
    accessible,
    accessibilityLabel,
    children,
  }: {
    accessible?: boolean;
    accessibilityLabel?: string;
    children?: unknown;
  }) =>
    mockCreateElement(
      'div',
      { 'data-accessible': accessible ? 'true' : undefined, 'aria-label': accessibilityLabel },
      children as never
    ),
}));

jest.mock('@/hooks/useTheme', () => ({
  useTheme: () => ({
    colors: {
      macros: { protein: { text: '#000' }, carbs: { text: '#000' }, fat: { text: '#000' } },
      background: { ink10: '#000' },
    },
  }),
}));

jest.mock('@/hooks/useFormatAppNumber', () => ({
  useFormatAppNumber: () => ({ formatInteger: (value: number) => String(value) }),
}));

jest.mock('@/hooks/useEnergyUnit', () => ({
  useEnergyUnit: () => ({
    formatEnergy: (value: number) => String(value),
    unitLabel: 'kcal',
  }),
}));

jest.mock('platework/src/components/SkeletonLoader', () => ({
  useSkeletonMask: () => (node: unknown) => node,
}));

jest.mock('platework/src/components/ListAddButton', () => ({
  ListAddButton: () => null,
}));

jest.mock('@/utils/blurFilter', () => ({
  INTAKE_BLUR: {},
  INTAKE_HEAVY_BLUR: {},
}));

let mockIntuitiveEatingMode = false;
jest.mock('@/hooks/useSettings', () => ({
  useSettings: () => ({ intuitiveEatingMode: mockIntuitiveEatingMode }),
}));

function summaryLabel(container: HTMLElement) {
  return container.querySelector('[data-accessible="true"]')?.getAttribute('aria-label');
}

describe('MealSectionHeader macro summary accessibility', () => {
  it('spells out total carbs, not the visible short label', () => {
    const { container } = render(
      mockCreateElement(MealSectionHeader, {
        title: 'Lunch',
        totalCalories: 600,
        totalProtein: 108.4,
        totalCarbs: 60.6,
        totalFat: 16,
      })
    );

    expect(summaryLabel(container)).toBe(
      'food.macros.protein: 108 g, food.macros.carbsTotal: 61 g, food.macros.fat: 16 g'
    );
  });

  it('reports zero grams when intuitive eating hides the numbers', () => {
    mockIntuitiveEatingMode = true;
    const { container } = render(
      mockCreateElement(MealSectionHeader, {
        title: 'Lunch',
        totalCalories: 600,
        totalProtein: 108,
        totalCarbs: 61,
        totalFat: 16,
      })
    );

    expect(summaryLabel(container)).toBe(
      'food.macros.protein: 0 g, food.macros.carbsTotal: 0 g, food.macros.fat: 0 g'
    );
    mockIntuitiveEatingMode = false;
  });
});
