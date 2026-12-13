import { render } from '@testing-library/react';

import { WeeklyReviewCard } from '@/components/WeeklyReviewCard';
import { useTheme } from '@/hooks/useTheme';
import { useWeeklyReviewStatus } from '@/hooks/useWeeklyReviewStatus';
import { THEMES } from '@/theme';

jest.mock('@/lang/lang', () => ({
  __esModule: true,
  default: { t: (key: string) => key, language: 'en-US' },
}));
jest.mock('@/hooks/useTheme', () => ({ useTheme: jest.fn() }));
jest.mock('@/hooks/useWeeklyReviewStatus', () => ({ useWeeklyReviewStatus: jest.fn() }));
jest.mock('expo-router', () => ({ useRouter: () => ({ push: jest.fn() }) }));
jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key, i18n: { language: 'en-US' } }),
}));
jest.mock('lucide-react-native', () => ({
  CalendarCheck: () => null,
  CalendarClock: () => null,
  ChevronRight: () => null,
}));

describe('WeeklyReviewCard status', () => {
  beforeEach(() => {
    jest.mocked(useTheme).mockReturnValue(THEMES['kinetic-depth']);
  });

  it.each([
    ['the full card', {}],
    ['the quiet row', { quietUntilReady: true }],
  ])('claims no status on %s before it has loaded', (_, props) => {
    jest.mocked(useWeeklyReviewStatus).mockReturnValue(null);
    const { queryByText, getByRole } = render(<WeeklyReviewCard {...props} />);

    expect(queryByText('weeklyReview.upcoming')).toBeNull();
    expect(getByRole('button', { name: 'weeklyReview.title' })).toBeTruthy();
  });

  it('says upcoming once the status has loaded and nothing is due', () => {
    jest
      .mocked(useWeeklyReviewStatus)
      .mockReturnValue({ ready: false, reviewed: false, start: 0, end: 86400000, next: 0 });
    const { getByText, getByRole } = render(<WeeklyReviewCard compact />);

    expect(getByText('weeklyReview.upcoming')).toBeTruthy();
    expect(getByRole('button', { name: 'weeklyReview.title, weeklyReview.upcoming' })).toBeTruthy();
  });
});
