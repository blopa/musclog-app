import { render } from '@testing-library/react';
import { ListRow } from 'platework/src/components/ListRow';
import { useIsCramped } from 'platework/src/hooks/useIsCramped';
import { createElement } from 'react';
import { Platform } from 'react-native';

import { useTheme } from '@/hooks/useTheme';
import { THEMES } from '@/theme';

const mockPressableProps: Record<string, unknown>[] = [];

const mockRenderPressable = (Component: unknown, props: Record<string, unknown>, ref: unknown) =>
  createElement(Component as 'div', { ...props, ref });

jest.mock('react-native', () => {
  const actual = jest.requireActual('react-native');
  const { forwardRef: mockForwardRef } = jest.requireActual('react');

  return {
    ...actual,
    Pressable: mockForwardRef((props: Record<string, unknown>, ref: unknown) => {
      mockPressableProps.push(props);

      return mockRenderPressable(actual.Pressable, props, ref);
    }),
  };
});
jest.mock('@/hooks/useTheme', () => ({ useTheme: jest.fn() }));
jest.mock('lucide-react-native', () => new Proxy({}, { get: () => () => null }));
jest.mock('platework/src/hooks/useIsCramped', () => ({ useIsCramped: jest.fn() }));

const mockedTheme = jest.mocked(useTheme);
const mockedCramped = jest.mocked(useIsCramped);
const flat = THEMES['kinetic-depth'];
const plated = THEMES['kinetic-retro'];

function setPlatform(os: string) {
  Object.defineProperty(Platform, 'OS', { configurable: true, value: os });
}

const originalOs = Platform.OS;

describe('ListRow press ripple', () => {
  beforeEach(() => {
    mockPressableProps.length = 0;
    mockedCramped.mockReturnValue(false);
  });

  afterEach(() => {
    setPlatform(originalOs);
  });

  describe('android on the flat skin', () => {
    beforeEach(() => {
      setPlatform('android');
      mockedTheme.mockReturnValue(flat);
    });

    it.each([
      ['filled', 'filled'],
      ['card', 'card'],
      ['grouped', 'grouped'],
    ] as const)('gives the %s row the neutral ripple', (variant) => {
      mockPressableProps.length = 0;
      render(<ListRow title="Units" variant={variant} onPress={jest.fn()} />);

      const pressable = mockPressableProps[0];
      expect(pressable.android_ripple).toEqual(
        expect.objectContaining({ color: flat.colors.background.ink10 })
      );
      expect(pressable.unstable_pressDelay).toBe(130);
    });

    it('clips the filled and card rows but not the grouped one', () => {
      mockPressableProps.length = 0;
      render(<ListRow title="Filled" variant="filled" onPress={jest.fn()} />);
      render(<ListRow title="Card" variant="card" onPress={jest.fn()} />);
      render(<ListRow title="Grouped" variant="grouped" onPress={jest.fn()} />);

      const [filled, card, grouped] = mockPressableProps;
      expect(String(filled.className)).toContain('overflow-hidden');
      expect(String(card.className)).toContain('overflow-hidden');
      expect(String(grouped.className)).not.toContain('overflow-hidden');
    });
  });

  it('adds no ripple on ios', () => {
    setPlatform('ios');
    mockedTheme.mockReturnValue(flat);
    render(<ListRow title="Units" variant="card" onPress={jest.fn()} />);

    expect(mockPressableProps[0].android_ripple).toBeUndefined();
  });

  it('strips the ripple from a plated non-grouped row', () => {
    setPlatform('android');
    mockedTheme.mockReturnValue(plated);
    render(<ListRow title="Units" variant="filled" onPress={jest.fn()} />);

    expect(mockPressableProps[0].android_ripple).toBeUndefined();
  });
});
