import { fireEvent, render } from '@testing-library/react';
import type { ReactNode } from 'react';

import { PickerFieldSurface } from '@/components/modals/PickerFieldSurface';
import { useTheme } from '@/hooks/useTheme';
import { THEMES } from '@/theme';

jest.mock('@/hooks/useTheme', () => ({ useTheme: jest.fn() }));
jest.mock('lucide-react-native', () => ({ Edit: () => null, SquarePen: () => null }));
jest.mock('react-native-svg', () => {
  const host =
    (tag: string) =>
    ({ children, ...props }: { children?: ReactNode } & Record<string, unknown>) =>
      require('react').createElement(tag, props, children);

  return { __esModule: true, default: host('svg'), Path: host('path') };
});

const mockedTheme = jest.mocked(useTheme);

const fieldIsPlated = (button: HTMLElement) => {
  for (let node = button.parentElement; node; node = node.parentElement) {
    if (node.style.paddingBottom === '4px') {
      return true;
    }
  }

  return false;
};

const field = (embedded: boolean, onPress = jest.fn()) => (
  <PickerFieldSurface onPress={onPress} disabled={false} embedded={embedded} isCompact={false}>
    <span>12 December</span>
  </PickerFieldSurface>
);

it.each([
  ['kinetic-depth', false, false],
  ['kinetic-retro', false, true],
  ['kinetic-retro', true, false],
] as const)('on %s with embedded=%s draws a plate: %s', (theme, embedded, expected) => {
  mockedTheme.mockReturnValue(THEMES[theme]);
  const onPress = jest.fn();
  const { getByRole } = render(field(embedded, onPress));

  expect(fieldIsPlated(getByRole('button'))).toBe(expected);
  fireEvent.click(getByRole('button'));
  expect(onPress).toHaveBeenCalledTimes(1);
});
