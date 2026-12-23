import { render } from '@testing-library/react';
import type { ReactNode } from 'react';

import { MealMacroIcon } from '@/components/nutrition/MealMacroIcon';
import { type DominantMacro } from '@/utils/dominantMacro';
import { macroIconVariant } from '@/utils/macroIconVariant';

jest.mock('react-native-svg', () => {
  const host =
    (tag: string) =>
    ({ children, ...props }: { children?: ReactNode } & Record<string, unknown>) =>
      require('react').createElement(tag, props, children);

  return {
    __esModule: true,
    default: host('svg'),
    Circle: host('circle'),
    Ellipse: host('ellipse'),
    G: host('g'),
    Path: host('path'),
  };
});

function fillsOf(container: HTMLElement) {
  return Array.from(container.querySelectorAll('path, circle')).map((node) =>
    node.getAttribute('fill')
  );
}

const VARIANT_FILLS: Record<DominantMacro, [string, string, string]> = {
  protein: ['#FF9600', '#FFBC47', '#FFC800'],
  carbs: ['#EDA639', '#FFFAF2', '#F89100'],
  fat: ['#BC4B00', '#FFBE5C', '#FFDA00'],
};

const PLATE_FILL = '#389F08';

function idWithVariant(variant: number): string {
  for (let index = 0; ; index += 1) {
    const id = `food-${index}`;

    if (macroIconVariant(id) === variant) {
      return id;
    }
  }
}

describe('MealMacroIcon', () => {
  it('draws the drumstick for a protein-dominant meal', () => {
    const { container } = render(
      <MealMacroIcon macros={{ protein: 30, carbs: 10, fat: 5 }} size={48} />
    );

    expect(container.querySelector('svg[viewBox="0 0 512 512"]')).not.toBeNull();
    expect(fillsOf(container)).toContain('#FF9600');
  });

  it('draws the potato for a carbs-dominant meal', () => {
    const { container } = render(
      <MealMacroIcon macros={{ carbs: 60, protein: 5, fat: 2 }} size={48} />
    );

    expect(fillsOf(container)).toContain('#EDA639');
    expect(container.querySelectorAll('ellipse')).toHaveLength(3);
  });

  it('draws the avocado for a fat-dominant meal', () => {
    const { container } = render(<MealMacroIcon macros={{ fat: 40 }} size={48} />);

    expect(fillsOf(container)).toContain('#BC4B00');
  });

  it('draws the general plate when there is no macro', () => {
    const { container } = render(
      <MealMacroIcon macros={{ protein: 0, carbs: 0, fat: 0 }} size={48} />
    );

    expect(container.querySelector('svg[viewBox="0 0 512 512"]')).not.toBeNull();
    expect(container.querySelectorAll('circle')).toHaveLength(2);
    expect(fillsOf(container)).toContain(PLATE_FILL);
  });

  it('draws the plate with an id when there is no macro', () => {
    const { container } = render(
      <MealMacroIcon id={idWithVariant(2)} macros={{ protein: 0, carbs: 0, fat: 0 }} size={48} />
    );

    expect(fillsOf(container)).toContain(PLATE_FILL);
  });

  it.each(
    (Object.keys(VARIANT_FILLS) as DominantMacro[]).flatMap((macro) =>
      VARIANT_FILLS[macro].map((fill, variant) => [macro, variant, fill] as const)
    )
  )('draws the %s variant %i for an id that maps to it', (macro, variant, fill) => {
    const macros = { [macro]: 40 };
    const { container } = render(
      <MealMacroIcon id={idWithVariant(variant)} macros={macros} size={48} />
    );

    expect(fillsOf(container)).toContain(fill);
  });

  it('keeps the same drawing for the same id across renders', () => {
    const id = idWithVariant(1);
    const first = render(<MealMacroIcon id={id} macros={{ carbs: 40 }} size={48} />);
    const firstFills = fillsOf(first.container);
    first.unmount();

    const second = render(<MealMacroIcon id={id} macros={{ carbs: 40 }} size={48} />);

    expect(fillsOf(second.container)).toEqual(firstFills);
  });

  it('draws the first variant when no id is given', () => {
    const { container } = render(<MealMacroIcon macros={{ fat: 40 }} size={48} />);

    expect(fillsOf(container)).toContain(VARIANT_FILLS.fat[0]);
  });

  it('sizes the svg to the requested size', () => {
    const { container } = render(<MealMacroIcon macros={{ fat: 40 }} size={64} />);

    expect(container.querySelector('svg')?.getAttribute('width')).toBe('64');
  });
});
