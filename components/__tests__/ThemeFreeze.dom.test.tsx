/**
 * @jest-environment jsdom
 */

import { render } from '@testing-library/react';
import type { ReactNode } from 'react';

import { ThemeFreeze, ThemeProvider } from '@/context/ThemeContext';
import { useSettings } from '@/hooks/useSettings';
import { useThemeId } from '@/hooks/useTheme';

jest.mock('nativewind', () => ({
  __esModule: true,
  colorScheme: { set: jest.fn() },
  vars: (values: Record<string, unknown>) => values,
}));

jest.mock('@/hooks/useSettings', () => ({
  useSettings: jest.fn(),
}));

const mockUseSettings = useSettings as jest.Mock;

let renders: string[] = [];

function Probe() {
  const themeId = useThemeId();
  renders.push(themeId);
  return <span data-testid="probe">{themeId}</span>;
}

const probe = <Probe />;

function app(frozen: boolean, child: ReactNode = probe) {
  return (
    <ThemeProvider>
      <ThemeFreeze frozen={frozen}>{child}</ThemeFreeze>
    </ThemeProvider>
  );
}

describe('ThemeFreeze', () => {
  beforeEach(() => {
    renders = [];
    mockUseSettings.mockReturnValue({ theme: 'kinetic-depth' });
  });

  it('keeps a frozen subtree on the theme it had and skips its re-render', () => {
    const { rerender, getByTestId } = render(app(true));
    expect(getByTestId('probe').textContent).toBe('kinetic-depth');
    renders = [];

    mockUseSettings.mockReturnValue({ theme: 'kinetic-light' });
    rerender(app(true));

    expect(getByTestId('probe').textContent).toBe('kinetic-depth');
    expect(renders).toEqual([]);
  });

  it('shows the current theme in the same render the subtree is thawed', () => {
    const { rerender, getByTestId } = render(app(true));
    mockUseSettings.mockReturnValue({ theme: 'kinetic-light' });
    rerender(app(true));
    renders = [];

    rerender(app(false));

    expect(getByTestId('probe').textContent).toBe('kinetic-light');
    expect(renders).toEqual(['kinetic-light']);
  });

  it('follows the theme while not frozen', () => {
    const { rerender, getByTestId } = render(app(false));

    mockUseSettings.mockReturnValue({ theme: 'kinetic-scope' });
    rerender(app(false));

    expect(getByTestId('probe').textContent).toBe('kinetic-scope');
  });

  it('holds the theme current at the moment it is frozen', () => {
    const { rerender, getByTestId } = render(app(false));
    mockUseSettings.mockReturnValue({ theme: 'kinetic-scope' });
    rerender(app(false));

    rerender(app(true));
    mockUseSettings.mockReturnValue({ theme: 'kinetic-shock' });
    rerender(app(true));

    expect(getByTestId('probe').textContent).toBe('kinetic-scope');
  });
});
