import { render } from '@testing-library/react';
import * as Reanimated from 'react-native-reanimated';

import { useTheme } from '@/hooks/useTheme';
import { THEMES } from '@/theme';
import { ThemedActivityIndicator } from '@/components/theme/ThemedActivityIndicator';

jest.mock('@/hooks/useTheme', () => ({ useTheme: jest.fn() }));

const mockedTheme = jest.mocked(useTheme);

it.each(['kinetic-retro', 'kinetic-retro-light'] as const)(
  'shows a square progress indicator on %s',
  (theme) => {
    mockedTheme.mockReturnValue(THEMES[theme]);
    const { getByRole } = render(<ThemedActivityIndicator color="#ff0000" />);
    const indicator = getByRole('progressbar');
    expect(indicator.querySelector('svg')).toBeNull();
    expect(indicator.children).toHaveLength(1);
    const square = indicator.firstElementChild as HTMLElement;
    expect(square.style.width).toBeTruthy();
    expect(square.style.width).toBe(square.style.height);
    expect(square.style.backgroundColor).toBe('rgb(255, 0, 0)');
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
  expect(timing).toHaveBeenCalledWith(1, expect.objectContaining({ duration: 18000 }));
  unmount();

  timing.mockClear();
  motion.mockReturnValue(true);
  const { getByRole } = render(<ThemedActivityIndicator color="#ff0000" />);
  expect(getByRole('progressbar').children).toHaveLength(1);
  expect(timing).not.toHaveBeenCalled();
  jest.restoreAllMocks();
});
