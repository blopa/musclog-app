import { renderHook, waitFor } from '@testing-library/react';

import type UserMetric from '@/database/models/UserMetric';
import { UserMetricService } from '@/database/services/UserMetricService';
import { useUserMetricDataLogs } from '@/hooks/useUserMetricDataLogs';
import { type DataLogFilterState, EMPTY_FILTERS } from '@/utils/dataLogFilters';

let mockUnits: 'metric' | 'imperial' = 'metric';

jest.mock('@/database/services/UserMetricService', () => ({
  UserMetricService: { getMetricsHistory: jest.fn() },
}));
jest.mock('@/hooks/useTheme', () => {
  const theme: unknown = new Proxy({}, { get: () => theme });

  return { useTheme: () => theme };
});
jest.mock('@/hooks/useSettings', () => ({
  useSettings: () => ({ units: mockUnits }),
}));
jest.mock('react-i18next', () => ({
  initReactI18next: { type: '3rdParty', init: () => undefined },
  useTranslation: () => ({ t: (key: string) => key }),
}));
jest.mock('@/hooks/useDateFnsLocale', () => ({
  useDateFnsLocale: () => require('date-fns/locale').enUS,
}));
jest.mock('@/utils/formatDateLabels', () => ({
  formatRelativeDay: (timestamp: number) => `day-${timestamp}`,
}));

const getMetricsHistory = UserMetricService.getMetricsHistory as jest.Mock;

const TIMESTAMP = new Date(2026, 5, 10).getTime();

function makeMetric(
  id: string,
  value: number,
  type = 'weight',
  date = TIMESTAMP,
  timezone?: string
) {
  const getDecrypted = jest.fn(async () => ({ value, unit: 'kg', date }));

  return { id, type, date, timezone, getDecrypted } as unknown as UserMetric & {
    getDecrypted: jest.Mock;
  };
}

function render(filters: DataLogFilterState = EMPTY_FILTERS.userMetric) {
  return renderHook(() =>
    useUserMetricDataLogs({ visible: true, batchSize: 10, metricType: 'weight', filters })
  );
}

const displayedValues = (hook: ReturnType<typeof render>) =>
  hook.result.current.dayGroups.flatMap((group) =>
    group.items.map((item) => ({ value: item.metricValue, unit: item.metricUnit }))
  );

describe('useUserMetricDataLogs', () => {
  beforeEach(() => {
    getMetricsHistory.mockReset();
    mockUnits = 'metric';
  });

  it('shows a weight stored in kg in metric and in pounds in imperial', async () => {
    getMetricsHistory.mockResolvedValue([makeMetric('w1', 80)]);
    const hook = render();
    await waitFor(() => expect(hook.result.current.isLoading).toBe(false));

    expect(displayedValues(hook)).toEqual([{ value: 80, unit: 'kg' }]);

    mockUnits = 'imperial';
    hook.rerender();

    const [imperial] = displayedValues(hook);
    expect(imperial.value).toBeCloseTo(176.4, 0);
    expect(imperial.unit).toBe('lbs');
  });

  it.each([
    ['-05:00', 9],
    ['+09:00', 10],
  ] as const)(
    'groups a metric by its stored %s timezone calendar day',
    async (timezone, expectedDay) => {
      const date = Date.UTC(2026, 5, 10, 1);
      getMetricsHistory.mockResolvedValue([makeMetric('tz', 80, 'weight', date, timezone)]);
      const hook = render();
      await waitFor(() => expect(hook.result.current.isLoading).toBe(false));

      expect(hook.result.current.dayGroups[0].dateTimestamp).toBe(
        new Date(2026, 5, expectedDay).getTime()
      );
    }
  );

  it('re-presents loaded rows on a units change without reading or fetching again', async () => {
    const metric = makeMetric('w1', 80);
    getMetricsHistory.mockResolvedValue([metric]);
    const hook = render();
    await waitFor(() => expect(hook.result.current.isLoading).toBe(false));

    expect(getMetricsHistory).toHaveBeenCalledTimes(1);
    expect(metric.getDecrypted).toHaveBeenCalledTimes(1);

    mockUnits = 'imperial';
    hook.rerender();

    expect(displayedValues(hook)[0].unit).toBe('lbs');
    expect(getMetricsHistory).toHaveBeenCalledTimes(1);
    expect(metric.getDecrypted).toHaveBeenCalledTimes(1);
  });

  it('fetches without a date range when none is selected', async () => {
    getMetricsHistory.mockResolvedValue([]);
    const hook = render();
    await waitFor(() => expect(hook.result.current.isLoading).toBe(false));

    expect(getMetricsHistory).toHaveBeenCalledWith('weight', undefined, expect.any(Number), 0);
  });

  it('fetches the selected date range', async () => {
    getMetricsHistory.mockResolvedValue([]);
    const hook = render({ variant: 'userMetric', selected: { range: ['7d'] } });
    await waitFor(() => expect(hook.result.current.isLoading).toBe(false));

    expect(getMetricsHistory).toHaveBeenCalledWith(
      'weight',
      { startDate: expect.any(Number), endDate: expect.any(Number) },
      expect.any(Number),
      0
    );
  });
});
