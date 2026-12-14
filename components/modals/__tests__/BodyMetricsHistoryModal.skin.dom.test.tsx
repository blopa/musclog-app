import { fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';

import BodyMetricsHistoryModal from '@/components/modals/BodyMetricsHistoryModal';
import type UserMetric from '@/database/models/UserMetric';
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
jest.mock('@/hooks/useDisplayFont', () => ({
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
  useTranslation: () => ({ t: (key: string) => key }),
}));
jest.mock('@/components/decorativeSvgProps', () => ({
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
jest.mock('@/components/charts/LineChart', () => ({
  LineChart: () => <div data-testid="line-chart" />,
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

    for (const period of ['30D', '3M', '6M', '1Y']) {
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

    const activeRadio = screen.getByRole('radio', { name: '30D' });
    const activeLabel = screen.getByText('30D');
    expect(hasPlatePadding(activeRadio, plateOffset)).toBe(true);
    expect(activeLabel.style.fontStyle).toBe('italic');
    expect(activeLabel.style.color).toBe(cssColor(tones.primary.ink));

    for (const period of ['3M', '6M', '1Y']) {
      const inactiveRadio = screen.getByRole('radio', { name: period });
      const inactiveLabel = screen.getByText(period);
      expect(hasPlatePadding(inactiveRadio, plateOffset)).toBe(false);
      expect(
        Array.from(inactiveRadio.querySelectorAll('div')).some(
          (node) => node.style.borderRightWidth !== '' && node.style.borderRightWidth !== '0px'
        )
      ).toBe(false);
      expect(inactiveLabel.style.fontStyle).toBe('italic');
    }

    // Track wrapping the 4 radios is a single outlined dark SkinSurface
    const trackFace = activeRadio.parentElement!;
    expect(trackFace.style.backgroundColor).toBe(cssColor(tones.dark.fill));
    expect(trackFace.style.borderRightWidth).toBe(`${retro.skin.outline.regular}px`);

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

    // Switching period moves the primary plate to the newly selected period
    fireEvent.click(screen.getByRole('radio', { name: '3M' }));
    expect(hasPlatePadding(screen.getByRole('radio', { name: '3M' }), plateOffset)).toBe(true);
    expect(hasPlatePadding(screen.getByRole('radio', { name: '30D' }), plateOffset)).toBe(false);
  });
});
