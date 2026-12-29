import { render } from '@testing-library/react';
import { ProgressBar } from 'platework/src/components/ProgressBar';

import { useTheme } from '@/hooks/useTheme';
import { THEMES } from '@/theme';

jest.mock('@/hooks/useTheme', () => ({ useTheme: jest.fn() }));
jest.mock('react-native-reanimated', () => {
  const flatten = (style: unknown): Record<string, unknown>[] =>
    (Array.isArray(style) ? style.flatMap(flatten) : [style]).filter(
      (entry): entry is Record<string, unknown> => !!entry && typeof entry === 'object'
    );

  function AnimatedView({ style }: { style?: unknown }) {
    return require('react').createElement('div', {
      'data-testid': 'animated-fill',
      style: Object.assign({}, ...flatten(style)),
    });
  }

  return {
    __esModule: true,
    default: { View: AnimatedView },
    ReduceMotion: { System: 'system' },
    useSharedValue: (initial: number) => {
      const value = { current: initial };

      return { get: () => value.current, set: (next: number) => (value.current = next) };
    },
    useAnimatedStyle: (factory: () => Record<string, unknown>) => factory(),
    withTiming: (value: number) => value,
  };
});

const mockedTheme = jest.mocked(useTheme);

describe.each([
  ['flat', THEMES['kinetic-depth']],
  ['plated', THEMES['kinetic-retro']],
])('ProgressBar animated fill on the %s skin', (_skin, theme) => {
  it('sets its own height, colour and width because className never reaches Animated.View on web', () => {
    mockedTheme.mockReturnValue(theme);
    const { getByTestId } = render(<ProgressBar percent={60} animate />);
    const fill = getByTestId('animated-fill');

    expect(fill.getAttribute('class')).toBeNull();
    expect(fill.style.height).toBe('100%');
    expect(fill.style.width).toBe('60%');
    expect(fill.style.backgroundColor).not.toBe('');
  });

  it('clamps the animated width to 100%', () => {
    mockedTheme.mockReturnValue(theme);
    const { getByTestId } = render(<ProgressBar percent={140} animate />);

    expect(getByTestId('animated-fill').style.width).toBe('100%');
  });
});
