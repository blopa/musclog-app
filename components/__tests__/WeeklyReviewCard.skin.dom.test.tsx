import { fireEvent, render } from '@testing-library/react';
import type { ReactNode } from 'react';

import { WeeklyReviewCard } from '@/components/WeeklyReviewCard';
import { useTheme } from '@/hooks/useTheme';
import { THEMES } from '@/theme';

const mockPush = jest.fn();
let mockReady = true;
jest.mock('@/lang/lang', () => ({
  __esModule: true,
  default: { t: (key: string) => key, language: 'en-US' },
}));
jest.mock('@/hooks/useTheme', () => ({ useTheme: jest.fn() }));
jest.mock('@/hooks/useWeeklyReviewStatus', () => ({
  useWeeklyReviewStatus: () => ({ ready: mockReady, start: 0, end: 86400000, next: 0 }),
}));
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: (...args: unknown[]) => mockPush(...args) }),
}));
jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key, i18n: { language: 'en-US' } }),
}));
jest.mock('lucide-react-native', () => ({
  CalendarCheck: () => null,
  CalendarClock: () => null,
  ChevronRight: () => null,
}));
jest.mock('react-native-svg', () => {
  const host =
    (tag: string) =>
    ({ children, ...props }: { children?: ReactNode }) =>
      require('react').createElement(tag, props, children);
  return {
    __esModule: true,
    default: host('svg'),
    Circle: host('circle'),
    G: host('g'),
    Path: host('path'),
    Polygon: host('polygon'),
  };
});

describe('WeeklyReviewCard skin', () => {
  it.each(['kinetic-depth', 'kinetic-retro'] as const)('keeps the ready action on %s', (name) => {
    const theme = THEMES[name];
    jest.mocked(useTheme).mockReturnValue(theme);
    const { container, getByRole } = render(<WeeklyReviewCard />);
    fireEvent.click(getByRole('button', { name: 'weeklyReview.title, weeklyReview.ready' }));
    expect(mockPush).toHaveBeenCalled();
    const padded = Array.from(container.querySelectorAll<HTMLElement>('div')).filter(
      (node) => node.style.paddingRight === `${theme.skin.plateOffset.sm}px`
    );
    if (name === 'kinetic-retro') {
      expect(padded.length).toBeGreaterThan(0);
      expect(container.querySelector('svg')).not.toBeNull();
    } else {
      expect(container.querySelector('svg')).toBeNull();
      expect(padded).toHaveLength(0);
    }
  });
});

it.each([
  ['kinetic-depth', false],
  ['kinetic-retro', true],
] as const)('on %s the quiet one-line entry is plated: %s', (name, plated) => {
  mockReady = false;
  mockPush.mockClear();
  const theme = THEMES[name];
  jest.mocked(useTheme).mockReturnValue(theme);
  const { getByTestId } = render(<WeeklyReviewCard compact quietUntilReady />);

  const entry = getByTestId('weekly-review-entry');
  const offset = theme.skin.plateOffset.sm;
  expect(
    Array.from(entry.querySelectorAll<HTMLElement>('div')).some(
      (node) => offset > 0 && node.style.paddingRight === `${offset}px`
    )
  ).toBe(plated);
  fireEvent.click(entry);
  expect(mockPush).toHaveBeenCalledTimes(1);
  mockReady = true;
});
