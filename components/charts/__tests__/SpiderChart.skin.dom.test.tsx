import { render } from '@testing-library/react';

import { SpiderChart } from '@/components/charts/SpiderChart';
import { useTheme } from '@/hooks/useTheme';
import { THEMES } from '@/theme';

jest.mock('@/hooks/useTheme', () => ({ useTheme: jest.fn() }));
jest.mock('react-native-svg', () => {
  const { createElement } = jest.requireActual<typeof import('react')>('react');
  const element =
    (tag: string) =>
    ({ children, ...props }: Record<string, unknown>) =>
      createElement(tag, props, children as never);

  return {
    Line: element('line'),
    Polygon: element('polygon'),
    Svg: element('svg'),
    Text: element('text'),
  };
});

describe('SpiderChart skin', () => {
  it.each(['kinetic-depth', 'kinetic-retro', 'kinetic-retro-light'] as const)(
    'draws the data edge in the data colour on %s, so a shape with no area still shows',
    (id) => {
      jest.mocked(useTheme).mockReturnValue(THEMES[id]);
      const { container } = render(
        <SpiderChart axes={['Legs', 'Back', 'Core']} values={[100, 0, 0]} />
      );

      const data = [...container.querySelectorAll('polygon')].filter(
        (polygon) => polygon.getAttribute('fill') !== 'none'
      );
      expect(data).toHaveLength(1);
      expect(data[0].getAttribute('stroke')).toBe(data[0].getAttribute('fill'));
    }
  );
});
