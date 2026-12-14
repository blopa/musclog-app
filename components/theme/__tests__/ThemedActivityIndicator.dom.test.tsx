import { render } from '@testing-library/react';
import type { ReactNode } from 'react';
import * as Reanimated from 'react-native-reanimated';

import { useTheme } from '@/hooks/useTheme';
import { THEMES } from '@/theme';
import { ThemedActivityIndicator } from '@/components/theme/ThemedActivityIndicator';

jest.mock('@/hooks/useTheme', () => ({ useTheme: jest.fn() }));
jest.mock('react-native-svg', () => {
  const host =
    (tag: string) =>
    ({ children, ...props }: { children?: ReactNode } & Record<string, unknown>) =>
      require('react').createElement(tag, props, children);
  return { __esModule: true, default: host('svg'), Path: host('path') };
});

const mockedTheme = jest.mocked(useTheme);

it.each(['kinetic-retro', 'kinetic-retro-light'] as const)(
  'shows the butterfly progress indicator on %s',
  (theme) => {
    mockedTheme.mockReturnValue(THEMES[theme]);
    const { getByRole } = render(<ThemedActivityIndicator color="#ff0000" />);
    const indicator = getByRole('progressbar');
    expect(indicator.querySelector('svg path')).not.toBeNull();
    expect(indicator.style.width).toBe('20px');
    expect(indicator.style.height).toBe('20px');
  }
);

it.each([
  ['large', 48],
  [32, 32],
] as const)('uses the requested size %s for the retro indicator', (size, pixels) => {
  mockedTheme.mockReturnValue(THEMES['kinetic-retro']);
  const { getByRole } = render(<ThemedActivityIndicator size={size} color="#ff0000" />);
  expect(getByRole('progressbar').style.width).toBe(`${pixels}px`);
  expect(getByRole('progressbar').style.height).toBe(`${pixels}px`);
});

it('keeps the native activity indicator on a flat theme', () => {
  mockedTheme.mockReturnValue(THEMES['kinetic-depth']);
  const { getByRole } = render(
    <ThemedActivityIndicator size="large" color="#ff0000" style={{ marginTop: 7 }} />
  );
  const indicator = getByRole('progressbar');
  expect(indicator.querySelector('path')).toBeNull();
  expect(indicator.style.marginTop).toBe('7px');
});

it('runs a slow repeating animation and respects reduced motion', () => {
  mockedTheme.mockReturnValue(THEMES['kinetic-retro']);
  const motion = jest.spyOn(Reanimated, 'useReducedMotion').mockReturnValue(false);
  const timing = jest.spyOn(Reanimated, 'withTiming');
  const { unmount } = render(<ThemedActivityIndicator color="#ff0000" />);
  expect(timing).toHaveBeenCalledWith(1, expect.objectContaining({ duration: 12000 }));
  unmount();

  timing.mockClear();
  motion.mockReturnValue(true);
  const { getByRole } = render(<ThemedActivityIndicator color="#ff0000" />);
  expect(getByRole('progressbar').querySelector('svg path')).not.toBeNull();
  expect(timing).not.toHaveBeenCalled();
  jest.restoreAllMocks();
});
