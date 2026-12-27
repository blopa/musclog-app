import { fireEvent, render, screen } from '@testing-library/react';
import type { ComponentProps } from 'react';

import { AdaptiveComebackReview } from '@/components/weeklyReview/AdaptiveComebackReview';
import { useTheme } from '@/hooks/useTheme';
import { THEMES } from '@/theme';
import { DEFAULT_COMEBACK_STATE } from '@/utils/comeback/comebackState';

jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key, i18n: { language: 'en-US' } }),
}));
jest.mock('expo-router', () => ({ useRouter: () => ({ push: jest.fn() }) }));
jest.mock('@/lang/lang', () => ({
  __esModule: true,
  default: { t: (key: string) => key, language: 'en-US', resolvedLanguage: 'en-US' },
}));
jest.mock(
  'lucide-react-native',
  () =>
    new Proxy(
      { __esModule: true },
      {
        get: (target, name) => (name in target ? target[name as keyof typeof target] : () => null),
      }
    )
);
jest.mock('react-native-svg', () => {
  const host = () => null;

  return {
    __esModule: true,
    default: host,
    Circle: host,
    G: host,
    Path: host,
    Polygon: host,
    Rect: host,
  };
});
jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));
jest.mock('@/hooks/useTheme', () => ({ useTheme: jest.fn() }));

type Props = ComponentProps<typeof AdaptiveComebackReview>;

function renderCheckin(overrides: Partial<Props> = {}) {
  const props: Props = {
    review: {
      startedAt: new Date(2026, 11, 7).getTime(),
      week: {
        calendarWeek: 1,
        goal: 'workouts',
        done: 1,
        target: 3,
      } as Props['review']['week'],
    },
    state: DEFAULT_COMEBACK_STATE,
    today: new Date(2026, 11, 14).getTime(),
    busy: false,
    onAnswer: jest.fn(),
    onPause: jest.fn(),
    onReduceGoal: jest.fn(),
    onExternalAttendance: jest.fn(),
    ...overrides,
  };
  render(<AdaptiveComebackReview {...props} />);

  return props;
}

describe.each(['kinetic-depth', 'kinetic-retro'] as const)('comeback check-in (%s)', (themeId) => {
  beforeEach(() => jest.mocked(useTheme).mockReturnValue(THEMES[themeId]));

  it('names what got in the way, offers its remedy and lets the person change it', () => {
    const { onPause } = renderCheckin();

    fireEvent.click(screen.getByText('comeback.support.barriers.illness'));
    fireEvent.click(screen.getByText('comeback.support.pause'));

    expect(onPause).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByText('comeback.support.change'));

    expect(screen.getByText('comeback.support.barriers.travel')).toBeTruthy();
  });

  it('answers with how the week felt', () => {
    const { onAnswer } = renderCheckin();

    fireEvent.click(screen.getByText('comeback.checkpoint.feel.hard'));

    expect(onAnswer).toHaveBeenCalledWith('hard');
  });

  it('takes no answer while it is saving', () => {
    const { onAnswer } = renderCheckin({ busy: true });

    fireEvent.click(screen.getByText('comeback.checkpoint.feel.hard'));

    expect(onAnswer).not.toHaveBeenCalled();
  });
});
