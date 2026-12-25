import { createElement, Fragment } from 'react';
import { render } from '@testing-library/react';
import { Platform } from 'react-native';

import { Chip } from '@/components/theme/Chip';
import { IconButton } from '@/components/theme/IconButton';
import { TabChip } from '@/components/theme/TabChip';
import { useTheme } from '@/hooks/useTheme';
import { THEMES } from '@/theme';

const mockPressableProps: Record<string, unknown>[] = [];

jest.mock('react-native', () => {
  const mockActual = jest.requireActual('react-native');
  const mockReact = jest.requireActual('react');
  return {
    ...mockActual,
    Pressable: mockReact.forwardRef((props: Record<string, unknown>, ref: unknown) => {
      mockPressableProps.push(props);
      return mockReact.createElement(mockActual.Pressable, { ...props, ref });
    }),
  };
});

jest.mock('@/hooks/useTheme', () => ({ useTheme: jest.fn() }));
jest.mock('lucide-react-native', () => new Proxy({}, { get: () => () => null }));

const mockedTheme = jest.mocked(useTheme);
const depth = THEMES['kinetic-depth'];
const retro = THEMES['kinetic-retro'];
const SomeIcon = () => null;

function setPlatform(value: string) {
  Object.defineProperty(Platform, 'OS', { configurable: true, value });
}

const originalOs = Platform.OS;

describe('press ripple on flat controls', () => {
  beforeEach(() => {
    mockPressableProps.length = 0;
    mockedTheme.mockReturnValue(depth);
  });

  afterEach(() => {
    setPlatform(originalOs);
  });

  it('gives a flat IconButton a neutral ripple on android', () => {
    setPlatform('android');
    render(<IconButton icon={SomeIcon} accessibilityLabel="x" />);

    const props = mockPressableProps.find((p) => p.accessibilityLabel === 'x');
    expect(props?.android_ripple).toEqual({
      color: depth.colors.background.ink10,
      borderless: false,
      foreground: true,
    });
    expect(props?.unstable_pressDelay).toBe(130);
  });

  it('gives a media IconButton the white ripple on android', () => {
    setPlatform('android');
    render(<IconButton icon={SomeIcon} accessibilityLabel="x" variant="media" />);

    const props = mockPressableProps.find((p) => p.accessibilityLabel === 'x');
    expect(props?.android_ripple).toEqual({
      color: depth.colors.overlay.alwaysWhite20,
      borderless: false,
      foreground: true,
    });
    expect(props?.unstable_pressDelay).toBe(130);
  });

  it('gives a flat Chip the neutral ripple on android', () => {
    setPlatform('android');
    render(<Chip label="x" />);

    const props = mockPressableProps.find((p) => p.accessibilityRole === 'radio');
    expect(props?.android_ripple).toEqual({
      color: depth.colors.background.ink10,
      borderless: false,
      foreground: true,
    });
    expect(props?.unstable_pressDelay).toBe(130);
  });

  it('gives a flat TabChip the neutral ripple on android', () => {
    setPlatform('android');
    render(<TabChip label="x" selected={false} role="radio" onPress={jest.fn()} testID="tab" />);

    const props = mockPressableProps.find((p) => p.accessibilityRole === 'radio');
    expect(props?.android_ripple).toEqual({
      color: depth.colors.background.ink10,
      borderless: false,
      foreground: true,
    });
  });

  it('adds no ripple props on ios', () => {
    setPlatform('ios');
    render(
      createElement(
        Fragment,
        null,
        createElement(IconButton, { icon: SomeIcon, accessibilityLabel: 'x' }),
        createElement(IconButton, { icon: SomeIcon, accessibilityLabel: 'y', variant: 'media' }),
        createElement(Chip, { label: 'z' })
      )
    );

    for (const props of mockPressableProps) {
      expect(props).not.toHaveProperty('android_ripple');
      expect(props).not.toHaveProperty('unstable_pressDelay');
    }
  });

  it('adds no ripple to a plated Chip on android', () => {
    setPlatform('android');
    mockedTheme.mockReturnValue(retro);
    render(<Chip label="x" />);

    const props = mockPressableProps.find((p) => p.accessibilityRole === 'radio');
    expect(props).toBeDefined();
    expect(props).not.toHaveProperty('android_ripple');
  });
});
