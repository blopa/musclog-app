import { render } from '@testing-library/react';
import { IconBadge } from 'platework/src/components/IconBadge';
import type { ReactNode } from 'react';

import { useTheme } from '@/hooks/useTheme';
import { THEMES } from '@/theme';

jest.mock('@/hooks/useTheme', () => ({ useTheme: jest.fn() }));
jest.mock('react-native-svg', () => {
  const host =
    (tag: string) =>
    ({ children, ...props }: { children?: ReactNode } & Record<string, unknown>) =>
      require('react').createElement(tag, props, children);

  return { __esModule: true, default: host('svg'), Path: host('path') };
});

const mockedTheme = jest.mocked(useTheme);

function Glyph({ color }: { size: number; color: string }) {
  return <span data-color={color} data-testid="glyph" />;
}

const plated = (root: Element) =>
  Array.from(root.querySelectorAll('div')).some((d) => d.style.paddingBottom === '4px');

it('is the tinted circle with the given ink on a flat theme', () => {
  mockedTheme.mockReturnValue(THEMES['kinetic-depth']);
  const { container, getByTestId } = render(
    <IconBadge icon={Glyph} color="#ff0000" backgroundColor="#00ff00" />
  );

  const badge = getByTestId('glyph').parentElement as HTMLElement;
  expect(badge.style.backgroundColor).toBe('rgb(0, 255, 0)');
  expect(getByTestId('glyph').getAttribute('data-color')).toBe('#ff0000');
  expect(plated(container)).toBe(false);
});

it('is a plated sticker with the sticker ink on the memphis skin', () => {
  mockedTheme.mockReturnValue(THEMES['kinetic-retro']);
  const { container, getByTestId } = render(
    <IconBadge icon={Glyph} color="#ff0000" backgroundColor="#00ff00" tone="lilac" />
  );

  expect(plated(container)).toBe(true);
  expect(getByTestId('glyph').getAttribute('data-color')).toBe(
    THEMES['kinetic-retro'].skin.tones?.lilac.ink
  );
});
