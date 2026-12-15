import { fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';

import { DataLogItemCard, DataLogItemCardSkeleton } from '@/components/modals/DataLogItemCard';
import { useIsCramped } from '@/hooks/useIsCramped';
import { useTheme } from '@/hooks/useTheme';
import { THEMES } from '@/theme';

jest.mock('@/lang/lang', () => ({
  __esModule: true,
  LANGUAGE_MULTIPLIERS: {},
  default: { t: (key: string) => key, language: 'en-US', resolvedLanguage: 'en-US' },
}));
jest.mock('@/hooks/useTheme', () => ({ useTheme: jest.fn() }));
jest.mock('@/hooks/useIsCramped', () => ({ useIsCramped: jest.fn(() => false) }));
jest.mock('@/hooks/useDisplayFont', () => ({
  useDisplayFont: () => ({ fontStyle: 'italic' }),
}));
jest.mock('@/components/decorativeSvgProps', () => ({
  DECORATIVE_SVG_PROPS: { 'aria-hidden': true },
}));
jest.mock('@react-native-vector-icons/material-icons/static', () => ({
  __esModule: true,
  default: ({ name }: { name: string }) =>
    require('react').createElement('span', { 'data-icon': name }),
}));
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
  useTranslation: () => ({
    t: (key: string) => key,
  }),
}));

const mockedTheme = jest.mocked(useTheme);
const mockedCramped = jest.mocked(useIsCramped);
const depth = THEMES['kinetic-depth'];
const retro = THEMES['kinetic-retro'];

const baseProps = {
  index: 0,
  name: 'Oatmeal',
  subtitle: '320 kcal · P 10 · C 54 · F 6',
  icon: 'restaurant',
  iconColor: '#111111',
  iconBgColor: '#eeeeee',
  isFavorite: false,
  onPress: jest.fn(),
};

describe.each([
  ['flat (kinetic-depth)', depth],
  ['plated (kinetic-retro)', retro],
])('DataLogItemCard in %s', (_label, theme) => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockedCramped.mockReturnValue(false);
    mockedTheme.mockReturnValue(theme);
  });

  it('renders the name and subtitle', () => {
    render(<DataLogItemCard {...baseProps} />);

    expect(screen.getByText('Oatmeal')).toBeTruthy();
    expect(screen.getByText('320 kcal · P 10 · C 54 · F 6')).toBeTruthy();
  });

  it('calls onPress from the more button', () => {
    const onPress = jest.fn();
    render(<DataLogItemCard {...baseProps} onPress={onPress} />);

    fireEvent.click(screen.getByLabelText('common.a11y.moreOptions'));

    expect(onPress).toHaveBeenCalled();
  });

  it('shows the favourite star only when favourited', () => {
    const { unmount } = render(<DataLogItemCard {...baseProps} isFavorite={false} />);
    expect(document.querySelector('[data-icon="star"]')).toBeNull();
    unmount();

    render(<DataLogItemCard {...baseProps} isFavorite />);
    expect(document.querySelector('[data-icon="star"]')).not.toBeNull();
  });

  it('hides the icon tile when cramped', () => {
    mockedCramped.mockReturnValue(false);
    const { unmount } = render(<DataLogItemCard {...baseProps} />);
    expect(document.querySelector('[data-icon="restaurant"]')).not.toBeNull();
    unmount();

    mockedCramped.mockReturnValue(true);
    render(<DataLogItemCard {...baseProps} />);
    expect(document.querySelector('[data-icon="restaurant"]')).toBeNull();
  });

  it('renders the loading skeleton without throwing', () => {
    const { container } = render(<DataLogItemCardSkeleton />);
    expect(container.firstChild).not.toBeNull();
  });
});
