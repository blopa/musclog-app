/**
 * @jest-environment jsdom
 */

import { render, screen } from '@testing-library/react';
import { SkinTag } from 'platework/src/components/SkinTag';
import type { ReactNode } from 'react';

import { useTheme } from '@/hooks/useTheme';
import { THEMES } from '@/theme';

jest.mock('@/lang/lang', () => ({
  __esModule: true,
  LANGUAGE_MULTIPLIERS: {},
  default: { t: (key: string) => key, language: 'en-US', resolvedLanguage: 'en-US' },
}));
jest.mock('@/hooks/useTheme', () => ({ useTheme: jest.fn() }));
jest.mock('platework/src/hooks/useDisplayFont', () => ({ useDisplayFont: () => ({}) }));
jest.mock('react-native-svg', () => {
  const host =
    (tag: string) =>
    ({ children, ...props }: { children?: ReactNode } & Record<string, unknown>) =>
      require('react').createElement(tag, props, children);

  return {
    __esModule: true,
    default: host('svg'),
    Path: host('path'),
    Polygon: host('polygon'),
    Rect: host('rect'),
  };
});

const normalizedColor = (color: string) => {
  const element = document.createElement('div');
  element.style.color = color;

  return element.style.color;
};

describe('SkinTag', () => {
  it.each(['kinetic-retro', 'kinetic-retro-light'] as const)(
    'keeps a neutral tag readable on %s',
    (id) => {
      jest.mocked(useTheme).mockReturnValue(THEMES[id]);
      render(<SkinTag label="Equipment" tone="neutral" />);

      expect(screen.getByText('Equipment').style.color).toBe(
        normalizedColor(THEMES[id].colors.text.primary)
      );
    }
  );
});
