import { render } from '@testing-library/react';
import { MemphisBackground } from 'platework/src/skin/MemphisBackground';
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
    Defs: host('defs'),
    G: host('g'),
    Path: host('path'),
    Pattern: host('pattern'),
    Rect: host('rect'),
  };
});

const mockedTheme = jest.mocked(useTheme);

describe('MemphisBackground', () => {
  it('draws no texture on flat themes', () => {
    mockedTheme.mockReturnValue(THEMES['kinetic-depth']);
    const { container, rerender } = render(<MemphisBackground />);
    expect(container.firstChild).toBeNull();

    mockedTheme.mockReturnValue(THEMES['kinetic-light']);
    rerender(<MemphisBackground />);
    expect(container.firstChild).toBeNull();
  });

  it('follows hasBackground, not isPlated', () => {
    mockedTheme.mockReturnValue({
      ...THEMES['kinetic-depth'],
      skin: { ...THEMES['kinetic-depth'].skin, hasBackground: true },
    });
    const { container } = render(<MemphisBackground />);
    expect(container.querySelector('svg')).not.toBeNull();
  });
});
