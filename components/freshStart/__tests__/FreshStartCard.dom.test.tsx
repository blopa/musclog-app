/**
 * @jest-environment jsdom
 */

import { fireEvent, render } from '@testing-library/react';

import { FreshStartCard } from '@/components/freshStart/FreshStartCard';
import type { UseFreshStartResult } from '@/hooks/useFreshStart';

jest.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, options?: Record<string, unknown>) =>
      options ? `${key}|${JSON.stringify(options)}` : key,
  }),
}));
jest.mock('@/hooks/useLocalToday', () => ({ useLocalToday: () => new Date(2027, 0, 8).getTime() }));
jest.mock('@/hooks/useFormatAppNumber', () => ({
  useFormatAppNumber: () => ({ formatInteger: (value: number) => String(value) }),
}));
jest.mock('lucide-react-native', () => new Proxy({}, { get: () => () => null }));
jest.mock('@/components/skin/SkinBox', () => ({
  SkinBox: ({ children, testID }: { children: React.ReactNode; testID?: string }) => (
    <div data-testid={testID}>{children}</div>
  ),
}));
jest.mock('@/components/theme/Button', () => ({
  Button: ({ label, onPress, testID }: { label: string; onPress: () => void; testID?: string }) => (
    <button type="button" data-testid={testID} onClick={onPress}>
      {label}
    </button>
  ),
}));
jest.mock('@/components/theme/IconButton', () => ({
  IconButton: ({
    accessibilityLabel,
    onPress,
    testID,
  }: {
    accessibilityLabel: string;
    onPress: () => void;
    testID?: string;
  }) => (
    <button type="button" aria-label={accessibilityLabel} data-testid={testID} onClick={onPress} />
  ),
}));
jest.mock('@/components/charts/ActivityHeatmapStrip', () => ({
  ActivityHeatmapStrip: ({
    rows,
    dayCount,
    title,
    titleNode,
    sideAccessory,
  }: {
    rows: { key: string; trailing?: { text: string; accessibilityLabel: string } }[];
    dayCount: number;
    title: string;
    titleNode?: React.ReactNode;
    sideAccessory?: React.ReactNode;
  }) => (
    <div
      data-testid="strip"
      data-rows={rows.map((row) => row.key).join(',')}
      data-days={dayCount}
      data-title={title}
    >
      {titleNode}
      {rows.map((row) => (
        <span
          key={row.key}
          data-testid={`trailing-${row.key}`}
          aria-label={row.trailing?.accessibilityLabel}
        >
          {row.trailing?.text}
        </span>
      ))}
      {sideAccessory}
    </div>
  ),
}));
jest.mock('@/components/freshStart/FreshStartSheet', () => ({
  FreshStartSheet: ({ visible, mode }: { visible: boolean; mode: string }) => (
    <div data-testid="sheet" data-visible={String(visible)} data-mode={mode} />
  ),
}));

const base: UseFreshStartResult = {
  view: { kind: 'offer', tracks: ['training', 'food'], suppressComeback: false },
  progress: null,
  habits: null,
  state: { seasonYear: 2027, status: 'none', training: null, food: null, joinedAt: null },
  window: null,
  usualWeekdays: [],
  currentWeeklyGoal: null,
  workoutDayIsos: [],
  foodDayIsos: [],
  isLoading: false,
  join: jest.fn(),
  dismiss: jest.fn(async () => undefined),
  refresh: jest.fn(),
};

const joined = (overrides: Partial<UseFreshStartResult> = {}): UseFreshStartResult => ({
  ...base,
  view: { kind: 'joined', tracks: ['training', 'food'], suppressComeback: true },
  state: {
    seasonYear: 2027,
    status: 'joined',
    training: { perWeek: 3, weekdays: [], time: '18:00', remind: false },
    food: { daysPerWeek: 4 },
    joinedAt: new Date(2027, 0, 4).getTime(),
  },
  progress: {
    tracks: [
      { track: 'training', target: 3, done: 1, behind: false },
      { track: 'food', target: 4, done: 2, behind: false },
    ],
    isLastDay: false,
    totals: { training: 5, food: 9 },
  },
  ...overrides,
});

describe('FreshStartCard', () => {
  it('renders nothing when hidden', () => {
    const { container } = render(
      <FreshStartCard freshStart={{ ...base, view: { ...base.view, kind: 'hidden' } }} />
    );

    expect(container.firstChild).toBeNull();
  });

  it.each([
    [['training'], 'freshStart.card.bodyTraining'],
    [['food'], 'freshStart.card.bodyFood'],
    [['training', 'food'], 'freshStart.card.bodyBoth'],
  ] as const)('offers the body for tracks %j', (tracks, key) => {
    const { getByTestId, container } = render(
      <FreshStartCard freshStart={{ ...base, view: { ...base.view, tracks: [...tracks] } }} />
    );

    expect(getByTestId('fresh-start-card')).toBeTruthy();
    expect(container.textContent).toContain(key);
  });

  it('opens the sheet and dismisses', () => {
    const dismiss = jest.fn(async () => undefined);
    const { getByTestId } = render(<FreshStartCard freshStart={{ ...base, dismiss }} />);

    expect(getByTestId('sheet').getAttribute('data-visible')).toBe('false');
    fireEvent.click(getByTestId('fresh-start-open'));
    expect(getByTestId('sheet').getAttribute('data-visible')).toBe('true');
    expect(getByTestId('sheet').getAttribute('data-mode')).toBe('start');
    fireEvent.click(getByTestId('fresh-start-dismiss'));
    expect(dismiss).toHaveBeenCalled();
  });

  it('shows one compact strip card with a count per track and no dismiss when joined', () => {
    const { getByTestId, queryByTestId } = render(<FreshStartCard freshStart={joined()} />);

    expect(getByTestId('fresh-start-card-joined')).toBeTruthy();
    expect(getByTestId('trailing-training').textContent).toBe('1/3');
    expect(getByTestId('trailing-training').getAttribute('aria-label')).toContain(
      '"done":1,"target":3'
    );
    expect(getByTestId('trailing-food').textContent).toBe('2/4');
    expect(getByTestId('trailing-food').getAttribute('aria-label')).toContain('"count":4,"done":2');
    expect(getByTestId('strip').getAttribute('data-rows')).toBe('training,food');
    expect(getByTestId('strip').getAttribute('data-days')).toBe('7');
    expect(getByTestId('strip').getAttribute('data-title')).toBe('freshStart.joined.rest');
    expect(getByTestId('fresh-start-rest')).toBeTruthy();
    expect(queryByTestId('fresh-start-behind')).toBeNull();
    expect(queryByTestId('fresh-start-last-day')).toBeNull();
    expect(queryByTestId('fresh-start-totals')).toBeNull();
    expect(queryByTestId('fresh-start-dismiss')).toBeNull();
  });

  it('says the behind line instead of the rest line when a track is behind', () => {
    const base2 = joined();
    const { getByTestId, queryByTestId } = render(
      <FreshStartCard
        freshStart={{
          ...base2,
          progress: {
            ...base2.progress!,
            tracks: [{ track: 'training', target: 3, done: 0, behind: true }],
          },
        }}
      />
    );

    expect(getByTestId('fresh-start-behind')).toBeTruthy();
    expect(queryByTestId('fresh-start-rest')).toBeNull();
  });

  it('shows the last-day line with factual totals for committed tracks and opens edit', () => {
    const base2 = joined();
    const { getByTestId, queryByTestId } = render(
      <FreshStartCard
        freshStart={{
          ...base2,
          state: { ...base2.state, food: null },
          progress: { ...base2.progress!, isLastDay: true },
        }}
      />
    );
    const totals = getByTestId('fresh-start-totals').textContent ?? '';

    expect(getByTestId('fresh-start-last-day')).toBeTruthy();
    expect(queryByTestId('fresh-start-rest')).toBeNull();
    expect(totals).toContain('freshStart.joined.totalsTraining');
    expect(totals).not.toContain('freshStart.joined.totalsFood');
    fireEvent.click(getByTestId('fresh-start-edit'));
    expect(getByTestId('sheet').getAttribute('data-mode')).toBe('edit');
    expect(getByTestId('sheet').getAttribute('data-visible')).toBe('true');
  });
});
