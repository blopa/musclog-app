import { act, fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';

import BodyMetricsHistoryModal from '@/components/modals/BodyMetricsHistoryModal';
import type UserMetric from '@/database/models/UserMetric';
import { UserMetricService } from '@/database/services/UserMetricService';
import { useTheme } from '@/hooks/useTheme';
import { useUserMetrics } from '@/hooks/useUserMetrics';
import { THEMES } from '@/theme';

jest.mock('@/lang/lang', () => ({
  __esModule: true,
  LANGUAGE_MULTIPLIERS: {},
  default: { t: (key: string) => key, language: 'en-US', resolvedLanguage: 'en-US' },
}));
jest.mock('@/utils/inBackground', () => ({
  inBackground: jest.fn(),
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
jest.mock('@/hooks/useSettings', () => ({
  useSettings: () => ({ units: 'metric' }),
}));
jest.mock('@/hooks/useDateFnsLocale', () => ({
  useDateFnsLocale: () => require('date-fns/locale').enUS,
}));
jest.mock('@/hooks/useFormatAppNumber', () => ({
  useFormatAppNumber: () => ({
    locale: 'en-US',
    formatInteger: (value: number) => String(Math.trunc(value)),
    formatDecimal: (value: number, decimals = 1) => Number(value).toFixed(decimals),
  }),
}));
jest.mock('@/hooks/useUserMetrics', () => ({
  useUserMetrics: jest.fn(),
}));
jest.mock('@/database/services/UserMetricService', () => ({
  UserMetricService: { getLatest: jest.fn(() => Promise.resolve(null)) },
}));
jest.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, options?: Record<string, unknown>) =>
      options ? `${key}:${JSON.stringify(options)}` : key,
  }),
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
const lineChartPropsCalls: {
  data: { x: number; y: number }[];
  yAxisLabels: { label: string; yDomainValue: number }[];
}[] = [];
jest.mock('@/components/charts/LineChart', () => ({
  LineChart: (props: {
    data: { x: number; y: number }[];
    yAxisLabels: { label: string; yDomainValue: number }[];
  }) => {
    lineChartPropsCalls.push(props);
    return <div data-testid="line-chart" />;
  },
}));
jest.mock('@/components/modals/FullScreenModal', () => ({
  FullScreenModal: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));
jest.mock('@/components/modals/AddUserMetricEntryModal', () => ({
  __esModule: true,
  default: () => null,
}));
jest.mock('@/components/modals/BodyMetricsHistoryFilterMenu', () => ({
  BodyMetricsHistoryFilterMenu: () => null,
  DEFAULT_FILTERS: { sortOrder: 'newestFirst', trend: 'all' },
}));
jest.mock('@/components/cards/HistoryBodyMetricCard', () => ({
  HistoryBodyMetricCard: ({
    entry,
    index,
  }: {
    entry: { id: string; value: string; isBaseline?: boolean };
    index?: number;
  }) => (
    <div
      data-testid={`history-entry-${entry.id}`}
      data-index={index}
      data-baseline={String(Boolean(entry.isBaseline))}
    >
      {entry.value}
    </div>
  ),
}));

const mockedTheme = jest.mocked(useTheme);
const mockedUseUserMetrics = jest.mocked(useUserMetrics);

const depth = THEMES['kinetic-depth'];
const retro = THEMES['kinetic-retro'];

function cssColor(color: string): string {
  const probe = document.createElement('div');
  probe.style.color = color;
  return probe.style.color;
}

function hasPlatePadding(root: HTMLElement | null, offset: number): boolean {
  if (!root) {
    return false;
  }

  return Array.from(root.querySelectorAll('div')).some(
    (node) => node.style.paddingRight === `${offset}px`
  );
}

describe('BodyMetricsHistoryModal skin', () => {
  const sampleMetrics = [
    {
      metric: { id: 'm1', timezone: 'UTC' } as unknown as UserMetric,
      decrypted: { value: 85.9, unit: 'kg', date: Date.now() - 86_400_000 },
    },
    {
      metric: { id: 'm2', timezone: 'UTC' } as unknown as UserMetric,
      decrypted: { value: 85.0, unit: 'kg', date: Date.now() - 7 * 86_400_000 },
    },
  ];

  beforeEach(() => {
    lineChartPropsCalls.length = 0;
    mockedUseUserMetrics.mockReturnValue({
      metrics: sampleMetrics,
      latest: null,
      isLoading: false,
      isLoadingMore: false,
      hasMore: false,
      loadMore: jest.fn(),
    });
  });

  it('keeps flat hero value, period switcher, History heading, and Filter button unplated on flat skin', () => {
    mockedTheme.mockReturnValue(depth);
    render(<BodyMetricsHistoryModal visible onClose={jest.fn()} />);

    const currentValue = screen.getByText('85.9');
    const currentUnit = screen.getByText('kg');
    expect(currentValue.style.fontStyle).not.toBe('italic');
    expect(currentUnit.style.fontStyle).not.toBe('italic');

    for (const period of ['7D', '30D', '90D', '6M', '1Y', 'common.historyPeriod.all']) {
      const radio = screen.getByRole('radio', { name: period });
      expect(hasPlatePadding(radio, retro.skin.plateOffset.sm)).toBe(false);
    }

    const historyHeading = screen.getByText('bodyMetrics.history.title');
    expect(historyHeading.style.fontStyle).not.toBe('italic');
    expect(historyHeading.nextElementSibling).toBeNull();

    const filterText = screen.getByText('bodyMetrics.history.filter');
    expect(filterText.style.fontStyle).not.toBe('italic');
    expect(hasPlatePadding(filterText.parentElement, retro.skin.plateOffset.sm)).toBe(false);

    expect(screen.getByTestId('history-entry-m1').getAttribute('data-index')).toBe('0');
    expect(screen.getByTestId('history-entry-m1').getAttribute('data-baseline')).toBe('false');
    expect(screen.getByTestId('history-entry-m2').getAttribute('data-index')).toBe('1');
    expect(screen.getByTestId('history-entry-m2').getAttribute('data-baseline')).toBe('true');
  });

  it('renders retro displayFont, plated active period inside a single dark track, SectionLabel heading, and plated Filter button', () => {
    mockedTheme.mockReturnValue(retro);
    render(<BodyMetricsHistoryModal visible onClose={jest.fn()} />);

    const tones = retro.skin.tones!;
    const plateOffset = retro.skin.plateOffset.sm;

    const currentValue = screen.getByText('85.9');
    const currentUnit = screen.getByText('kg');
    expect(currentValue.style.fontStyle).toBe('italic');
    expect(currentUnit.style.fontStyle).toBe('italic');

    for (const period of ['7D', '30D', '90D', '6M', '1Y', 'common.historyPeriod.all']) {
      expect(screen.getByRole('radio', { name: period })).toBeTruthy();
    }

    const historyHeading = screen.getByText('bodyMetrics.history.title');
    expect(historyHeading.style.fontStyle).toBe('italic');
    const underline = historyHeading.nextElementSibling as HTMLElement | null;
    expect(underline).not.toBeNull();
    expect(underline!.style.backgroundColor).toBe(cssColor(tones.primary.fill));
    expect(underline!.style.height).toBe(`${retro.skin.outline.strong}px`);

    const filterButton = screen.getByRole('button', { name: 'bodyMetrics.history.filter' });
    const filterText = screen.getByText('bodyMetrics.history.filter');
    expect(hasPlatePadding(filterButton, plateOffset)).toBe(true);
    expect(filterText.style.fontStyle).toBe('italic');

    fireEvent.click(screen.getByRole('radio', { name: '90D' }));
    expect(hasPlatePadding(screen.getByRole('radio', { name: '90D' }), plateOffset)).toBe(true);
    expect(hasPlatePadding(screen.getByRole('radio', { name: '30D' }), plateOffset)).toBe(false);
  });
});

describe('BodyMetricsHistoryModal with nothing in the selected period', () => {
  const lastEntry = {
    getDecrypted: () =>
      Promise.resolve({ value: 85.9, unit: 'kg', date: new Date(2026, 6, 3, 9, 5).getTime() }),
  } as unknown as UserMetric;

  beforeEach(() => {
    mockedTheme.mockReturnValue(depth);
    jest.mocked(UserMetricService.getLatest).mockReset();
    jest.mocked(UserMetricService.getLatest).mockResolvedValue(lastEntry);
    mockedUseUserMetrics.mockReturnValue({
      metrics: [],
      latest: null,
      isLoading: false,
      isLoadingMore: false,
      hasMore: false,
      loadMore: jest.fn(),
    });
  });

  it('keeps every period selectable, ending with all time', async () => {
    render(<BodyMetricsHistoryModal visible onClose={jest.fn()} />);

    for (const period of ['7D', '30D', '90D', '6M', '1Y', 'common.historyPeriod.all']) {
      expect(screen.getByRole('radio', { name: period })).toBeTruthy();
    }

    expect(mockedUseUserMetrics.mock.calls.at(-1)?.[0].dateRange).toBeDefined();

    await act(async () => {
      await Promise.resolve();
    });
  });

  it('names the newest entry and offers to show all time', async () => {
    render(<BodyMetricsHistoryModal visible onClose={jest.fn()} />);

    expect(await screen.findByText(/bodyMetrics\.emptyPeriod\.lastEntry:/)).toBeTruthy();
    const hint = screen.getByText(/bodyMetrics\.emptyPeriod\.lastEntry:/).textContent ?? '';
    expect(hint).toContain('"value":"85.9 kg"');
    expect(hint).toContain('"date":"Jul 3, 2026"');
    expect(UserMetricService.getLatest).toHaveBeenCalledWith('weight');
    expect(screen.getAllByText('bodyMetrics.emptyPeriod.title').length).toBeGreaterThan(0);

    await act(async () => {
      fireEvent.click(screen.getByText('common.showAllTime'));
    });

    const lastCall = mockedUseUserMetrics.mock.calls.at(-1)?.[0];
    expect(lastCall).toMatchObject({ mode: 'history' });
    expect(lastCall?.dateRange).toBeUndefined();
  });

  it('asks for no date window at all while on all time', async () => {
    render(<BodyMetricsHistoryModal visible onClose={jest.fn()} />);

    await act(async () => {
      fireEvent.click(screen.getByRole('radio', { name: 'common.historyPeriod.all' }));
    });

    expect(mockedUseUserMetrics.mock.calls.at(-1)?.[0].dateRange).toBeUndefined();
    expect(screen.queryByText('common.showAllTime')).toBeNull();
    expect(screen.getAllByText('bodyMetrics.noDataAvailable').length).toBeGreaterThan(0);
  });

  it('shows the plain no-data text and no button when the metric has no entries anywhere', async () => {
    jest.mocked(UserMetricService.getLatest).mockResolvedValue(null);
    render(<BodyMetricsHistoryModal visible onClose={jest.fn()} />);

    await act(async () => {
      await Promise.resolve();
    });

    expect(screen.queryByText('common.showAllTime')).toBeNull();
  });

  it('enables reactivity for chart metrics, shows 1 y-axis label for flat data, and normalizes mixed kg/lbs weights', async () => {
    mockedUseUserMetrics.mockReturnValue({
      metrics: [
        {
          metric: { id: 'm-flat', timezone: 'UTC' } as unknown as UserMetric,
          decrypted: { value: 80, unit: 'kg', date: Date.now() },
        },
      ],
      latest: null,
      isLoading: false,
      isLoadingMore: false,
      hasMore: false,
      loadMore: jest.fn(),
    });

    render(<BodyMetricsHistoryModal visible onClose={jest.fn()} />);

    expect(mockedUseUserMetrics).toHaveBeenCalledWith(
      expect.objectContaining({ getAll: true, enableReactivity: true })
    );
    expect(lineChartPropsCalls.at(-1)?.yAxisLabels).toHaveLength(1);
    expect(lineChartPropsCalls.at(-1)?.yAxisLabels[0].label).toBe('80.0 kg');

    lineChartPropsCalls.length = 0;
    mockedUseUserMetrics.mockReturnValue({
      metrics: [
        {
          metric: { id: 'm-lbs', timezone: 'UTC' } as unknown as UserMetric,
          decrypted: { value: 165.347, unit: 'lbs', date: Date.now() - 86_400_000 },
        },
        {
          metric: { id: 'm-kg', timezone: 'UTC' } as unknown as UserMetric,
          decrypted: { value: 80, unit: 'kg', date: Date.now() },
        },
      ],
      latest: null,
      isLoading: false,
      isLoadingMore: false,
      hasMore: false,
      loadMore: jest.fn(),
    });

    render(<BodyMetricsHistoryModal visible onClose={jest.fn()} />);

    const chartCall = lineChartPropsCalls.at(-1)!;
    expect(chartCall.yAxisLabels.map((l) => l.label)).toEqual(['80.0 kg', '77.5 kg', '75.0 kg']);
    expect(chartCall.data[0].y).toBeLessThan(chartCall.data[1].y);

    await act(async () => {
      await Promise.resolve();
    });
  });
});
