import { fireEvent, render, screen } from '@testing-library/react';
import { useIsCramped } from 'platework/src/hooks/useIsCramped';
import type { ReactNode } from 'react';

import {
  PlatedHistoryCard,
  PlatedHistoryCardSkeleton,
} from '@/components/workout/PlatedHistoryCard';
import { PlatedSessionHero } from '@/components/workout/PlatedSessionHero';
import { useTheme } from '@/hooks/useTheme';
import { THEMES } from '@/theme';
import type { WorkoutHistoryItem } from '@/utils/workoutHistory';

jest.mock('@/lang/lang', () => ({
  __esModule: true,
  LANGUAGE_MULTIPLIERS: {},
  default: { t: (key: string) => key, language: 'en-US', resolvedLanguage: 'en-US' },
}));
jest.mock('@/hooks/useTheme', () => ({ useTheme: jest.fn() }));
jest.mock('platework/src/hooks/useIsCramped', () => ({ useIsCramped: jest.fn() }));
jest.mock('platework/src/hooks/useDisplayFont', () => ({ useDisplayFont: () => ({}) }));
jest.mock('platework/src/utils/decorativeSvgProps', () => ({
  DECORATIVE_SVG_PROPS: { 'aria-hidden': true },
}));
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
const mockedIsCramped = jest.mocked(useIsCramped);
const retro = THEMES['kinetic-retro'];

function HistoryIcon() {
  return <svg data-testid="history-icon" />;
}

function makeWorkout(overrides: Partial<WorkoutHistoryItem> = {}): WorkoutHistoryItem {
  return {
    id: 'w1',
    name: 'Push Day',
    date: 'Mon, Dec 1',
    dateTimestamp: 0,
    iconBgColor: '#000000',
    iconBgOpacity: '10',
    icon: HistoryIcon as WorkoutHistoryItem['icon'],
    prCount: null,
    stats: [
      { label: 'Duration', value: '47 min' },
      { label: 'Volume', value: '5,240 kg' },
      { label: 'Sets', value: '18' },
    ],
    ...overrides,
  };
}

describe('PlatedHistoryCard (retro)', () => {
  beforeEach(() => {
    mockedTheme.mockReturnValue(retro);
    mockedIsCramped.mockReturnValue(false);
  });

  it('renders the workout name, date, each stat label and value', () => {
    render(<PlatedHistoryCard workout={makeWorkout()} index={0} onPress={jest.fn()} />);

    expect(screen.getByText('Push Day')).toBeTruthy();
    expect(screen.getByText('Mon, Dec 1')).toBeTruthy();
    expect(screen.getByText('Duration')).toBeTruthy();
    expect(screen.getByText('47 min')).toBeTruthy();
    expect(screen.getByText('Volume')).toBeTruthy();
    expect(screen.getByText('5,240 kg')).toBeTruthy();
    expect(screen.getByText('Sets')).toBeTruthy();
    expect(screen.getByText('18')).toBeTruthy();
  });

  it('calls onPress when the card is pressed', () => {
    const onPress = jest.fn();
    render(<PlatedHistoryCard workout={makeWorkout()} index={0} onPress={onPress} />);

    fireEvent.click(screen.getByRole('button'));

    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('shows the personal-record chip only when prCount is above zero', () => {
    const { unmount } = render(
      <PlatedHistoryCard workout={makeWorkout({ prCount: 2 })} index={0} onPress={jest.fn()} />
    );
    expect(screen.getByText('pastWorkoutHistory.prBadge.plural')).toBeTruthy();
    unmount();

    render(
      <PlatedHistoryCard workout={makeWorkout({ prCount: null })} index={0} onPress={jest.fn()} />
    );
    expect(screen.queryByText('pastWorkoutHistory.prBadge.plural')).toBeNull();
    expect(screen.queryByText('pastWorkoutHistory.prBadge.singular')).toBeNull();
  });

  it('shows the leading sticker icon when the screen is not cramped', () => {
    render(<PlatedHistoryCard workout={makeWorkout()} index={0} onPress={jest.fn()} />);

    expect(screen.getByTestId('history-icon')).toBeTruthy();
  });

  it('hides the leading sticker icon when the screen is cramped', () => {
    mockedIsCramped.mockReturnValue(true);
    render(<PlatedHistoryCard workout={makeWorkout()} index={0} onPress={jest.fn()} />);

    expect(screen.queryByTestId('history-icon')).toBeNull();
    expect(screen.getByText('Push Day')).toBeTruthy();
  });

  it('renders the skeleton without throwing', () => {
    expect(() => render(<PlatedHistoryCardSkeleton index={0} />)).not.toThrow();
  });
});

describe('PlatedSessionHero (retro)', () => {
  beforeEach(() => {
    mockedTheme.mockReturnValue(retro);
  });

  it('renders the eyebrow, title and volume', () => {
    render(<PlatedSessionHero eyebrow="Today" title="Leg Day" volume="12,000 kg" />);

    expect(screen.getByText('Today')).toBeTruthy();
    expect(screen.getByText('Leg Day')).toBeTruthy();
    expect(screen.getByText('12,000 kg')).toBeTruthy();
  });

  it('renders description, timer and setsDone when given', () => {
    render(
      <PlatedSessionHero
        eyebrow="Today"
        title="Leg Day"
        description="Heavy squats"
        timer={{ value: '12:34', label: 'Elapsed' }}
        volume="12,000 kg"
        setsDone="9 of 12"
      />
    );

    expect(screen.getByText('Heavy squats')).toBeTruthy();
    expect(screen.getByText('12:34')).toBeTruthy();
    expect(screen.getByText('Elapsed')).toBeTruthy();
    expect(screen.getByText('9 of 12')).toBeTruthy();
  });

  it('omits description, timer and setsDone when null', () => {
    render(
      <PlatedSessionHero
        eyebrow="Today"
        title="Leg Day"
        description={null}
        timer={null}
        volume="12,000 kg"
        setsDone={null}
      />
    );

    expect(screen.queryByText('Elapsed')).toBeNull();
    expect(screen.queryByText('9 of 12')).toBeNull();
    expect(screen.getByText('12,000 kg')).toBeTruthy();
  });
});
