import { render, screen } from '@testing-library/react';
import { PlatedChip } from 'platework/src/skin/PlatedChip';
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
jest.mock('lucide-react-native', () => {
  const icon =
    (name: string) =>
    ({ color }: { color?: string }) =>
      require('react').createElement('svg', { 'data-icon': name, 'data-color': color });

  return new Proxy(
    { __esModule: true },
    {
      get: (target, name) =>
        name in target ? target[name as keyof typeof target] : icon(String(name)),
    }
  );
});
jest.mock('react-native-svg', () => {
  const host =
    (tag: string) =>
    ({ children, ...props }: { children?: ReactNode } & Record<string, unknown>) =>
      require('react').createElement(tag, props, children);

  return {
    __esModule: true,
    default: host('svg'),
    Circle: host('circle'),
    G: host('g'),
    Path: host('path'),
    Polygon: host('polygon'),
    Rect: host('rect'),
  };
});
jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

const mockedTheme = jest.mocked(useTheme);

describe('PlatedChip (retro)', () => {
  beforeEach(() => {
    mockedTheme.mockReturnValue(THEMES['kinetic-retro']);
  });

  it('renders the label', () => {
    render(<PlatedChip label="Chest day" tone="cyan" />);

    expect(screen.getByText('Chest day')).toBeTruthy();
  });

  it('renders a caption beside the label when one is passed', () => {
    render(<PlatedChip caption="Volume" label="5,240 kg" tone="cyan" />);

    expect(screen.getByText('Volume')).toBeTruthy();
    expect(screen.getByText('5,240 kg')).toBeTruthy();
  });

  it('omits the caption when none is passed', () => {
    render(<PlatedChip label="Only label" tone="cyan" />);

    expect(screen.getByText('Only label')).toBeTruthy();
    expect(screen.queryByText('Volume')).toBeNull();
  });

  it('renders the icon when one is passed', () => {
    const Star = () => <svg data-testid="chip-icon" />;
    render(<PlatedChip icon={Star as never} label="Star" tone="yellow" />);

    expect(screen.getByTestId('chip-icon')).toBeTruthy();
  });

  it('draws no icon when none is passed', () => {
    render(<PlatedChip label="Plain" tone="yellow" />);

    expect(screen.queryByTestId('chip-icon')).toBeNull();
  });
});
