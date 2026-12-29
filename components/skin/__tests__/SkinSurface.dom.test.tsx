import { render } from '@testing-library/react';
import { DecorLayer } from 'platework/src/skin/DecorLayer';
import { SkinSurface } from 'platework/src/skin/SkinSurface';
import { Text } from 'react-native';
import type { ReactNode } from 'react';

import { useTheme } from '@/hooks/useTheme';
import { THEMES } from '@/theme';

jest.mock('@/hooks/useTheme', () => ({ useTheme: jest.fn() }));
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
  };
});

const mockedTheme = jest.mocked(useTheme);
const depth = THEMES['kinetic-depth'];

describe('SkinSurface', () => {
  it('is a plain pair of views on a flat skin', () => {
    mockedTheme.mockReturnValue(depth);
    const { container } = render(
      <SkinSurface tone="primary" tier="slab">
        <Text>hello</Text>
      </SkinSurface>
    );

    expect(container.querySelector('svg')).toBeNull();
    expect(container.textContent).toBe('hello');
    expect(container.querySelectorAll('div').length).toBeLessThanOrEqual(4);
  });
});

describe('DecorLayer', () => {
  it('draws nothing on a flat skin', () => {
    mockedTheme.mockReturnValue(depth);
    const { container } = render(
      <DecorLayer placements={[{ shape: 'sparks', tone: 'pink', anchor: 'topRight' }]} />
    );

    expect(container.firstChild).toBeNull();
  });
});
