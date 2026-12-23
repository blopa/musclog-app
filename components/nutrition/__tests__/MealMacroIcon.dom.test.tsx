import { render } from '@testing-library/react';
import type { ReactNode } from 'react';

import { MealMacroIcon } from '@/components/nutrition/MealMacroIcon';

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
    expect(fillsOf(container)).toContain('#389F08');
  });

  it('sizes the svg to the requested size', () => {
    const { container } = render(<MealMacroIcon macros={{ fat: 40 }} size={64} />);

    expect(container.querySelector('svg')?.getAttribute('width')).toBe('64');
  });
});
