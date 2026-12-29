import { fireEvent, render, screen } from '@testing-library/react';
import { PlatedBandCard } from 'platework/src/skin/PlatedBandCard';
import type { ReactNode } from 'react';

import { CardioSummaryCard } from '@/components/workout/CardioSummaryCard';
import { PlatedWorkoutSummary } from '@/components/workout/PlatedWorkoutSummary';
import { VolumeTrendCard } from '@/components/workout/VolumeTrendCard';
import { useTheme } from '@/hooks/useTheme';
import { THEMES } from '@/theme';

jest.mock('@/lang/lang', () => ({
  __esModule: true,
  LANGUAGE_MULTIPLIERS: {},
  default: { t: (key: string) => key, language: 'en-US', resolvedLanguage: 'en-US' },
}));
jest.mock('@/hooks/useTheme', () => ({ useTheme: jest.fn() }));
jest.mock('platework/src/hooks/useDisplayFont', () => ({
  useDisplayFont: () =>
    (
      jest.requireMock('@/hooks/useTheme') as { useTheme: () => { skin: { displayFont: unknown } } }
    ).useTheme().skin.displayFont
      ? { fontStyle: 'italic' }
      : {},
}));
jest.mock('@/hooks/useFormatAppNumber', () => ({
  useFormatAppNumber: () => ({
    locale: 'en-US',
    formatInteger: String,
    formatRoundedDecimal: (value: number) => String(value),
  }),
}));
jest.mock('@/components/charts/LineChart', () => ({
  LineChart: () => null,
}));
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
  useTranslation: () => ({
    t: (key: string) => key,
  }),
}));

const mockedTheme = jest.mocked(useTheme);
const depth = THEMES['kinetic-depth'];
const retro = THEMES['kinetic-retro'];

const summaryProps = {
  duration: { value: '47', suffix: 'min' },
  volume: '5,240',
  volumeUnit: 'kg',
  energy: '312',
  energyUnit: 'kcal',
};

describe('PlatedWorkoutSummary (retro)', () => {
  beforeEach(() => {
    mockedTheme.mockReturnValue(retro);
  });

  it('shows the duration, volume and energy values with their units', () => {
    render(<PlatedWorkoutSummary {...summaryProps} />);

    expect(screen.getByText('47')).toBeTruthy();
    expect(screen.getByText('min')).toBeTruthy();
    expect(screen.getByText('5,240')).toBeTruthy();
    expect(screen.getByText('kg')).toBeTruthy();
    expect(screen.getByText('312')).toBeTruthy();
    expect(screen.getByText('kcal')).toBeTruthy();
  });

  it('calls onEdit from the edit key and onEditTime from the total-time area', () => {
    const onEdit = jest.fn();
    const onEditTime = jest.fn();
    render(<PlatedWorkoutSummary {...summaryProps} onEdit={onEdit} onEditTime={onEditTime} />);

    fireEvent.click(screen.getByLabelText('common.edit'));
    expect(onEdit).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByText('47'));
    expect(onEditTime).toHaveBeenCalledTimes(1);
  });

  it('renders no edit button when onEdit is omitted', () => {
    render(<PlatedWorkoutSummary {...summaryProps} />);

    expect(screen.queryByLabelText('common.edit')).toBeNull();
  });
});

describe('PlatedBandCard (retro)', () => {
  beforeEach(() => {
    mockedTheme.mockReturnValue(retro);
  });

  it('renders title, subtitle, trailing content and children', () => {
    render(
      <PlatedBandCard
        tone="cyan"
        title="Band title"
        subtitle="Band subtitle"
        trailing={<span>trailing-chip</span>}
      >
        <span>band-child</span>
      </PlatedBandCard>
    );

    expect(screen.getByText('Band title')).toBeTruthy();
    expect(screen.getByText('Band subtitle')).toBeTruthy();
    expect(screen.getByText('trailing-chip')).toBeTruthy();
    expect(screen.getByText('band-child')).toBeTruthy();
  });

  it('strikes the title through only when titleStruck is set', () => {
    const { rerender } = render(
      <PlatedBandCard tone="cyan" title="Struck" titleStruck>
        <span>child</span>
      </PlatedBandCard>
    );
    expect(screen.getByText('Struck').getAttribute('style')).toContain('line-through');

    rerender(
      <PlatedBandCard tone="cyan" title="Plain">
        <span>child</span>
      </PlatedBandCard>
    );
    expect(screen.getByText('Plain').getAttribute('style')).not.toContain('line-through');
  });
});

describe('VolumeTrendCard', () => {
  const trend = {
    percentage: 12,
    data: [1, 2, 3],
    labels: ['a', 'b', 'c'],
  } as unknown as Parameters<typeof VolumeTrendCard>[0]['trend'];

  it.each([
    ['retro', retro],
    ['flat', depth],
  ])('renders the title and percentage on %s', (_name, theme) => {
    mockedTheme.mockReturnValue(theme);
    render(<VolumeTrendCard trend={trend} />);

    expect(screen.getByText('workoutDetail.volumeTrend')).toBeTruthy();
    expect(screen.getByText('workoutDetail.volumeTrendPercentage')).toBeTruthy();
  });
});

describe('CardioSummaryCard', () => {
  it.each([
    ['retro', retro],
    ['flat', depth],
  ])('renders distance and pace on %s', (_name, theme) => {
    mockedTheme.mockReturnValue(theme);
    render(<CardioSummaryCard activity="run" distance="5.2 km" pace="5:45 /km" />);

    expect(screen.getByText('cardio.distance')).toBeTruthy();
    expect(screen.getByText('5.2 km')).toBeTruthy();
    expect(screen.getByText('cardio.pace')).toBeTruthy();
    expect(screen.getByText('5:45 /km')).toBeTruthy();
  });
});
