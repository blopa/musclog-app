import { act, renderHook, waitFor } from '@testing-library/react';

import { UserMetricService } from '@/database/services/UserMetricService';
import { useUserMetrics } from '@/hooks/useUserMetrics';

const mockObserveWithColumns = jest.fn();
const mockObserve = jest.fn();
const mockUnsubscribe = jest.fn();
const mockQueryCalls: unknown[][] = [];
let mockObserver: { next: (rows?: any[]) => void; error: (err?: unknown) => void };

jest.mock('@/database', () => ({
  database: {
    get: () => ({
      query: (...clauses: unknown[]) => {
        mockQueryCalls.push(clauses);
        const builder = {
          extend: (...more: unknown[]) => {
            mockQueryCalls.push(more);
            return builder;
          },
          observeWithColumns: (cols: string[]) => {
            mockObserveWithColumns(cols);
            return {
              subscribe: (observer: any) => {
                mockObserver = observer;
                return { unsubscribe: mockUnsubscribe };
              },
            };
          },
          observe: () => {
            mockObserve();
            return {
              subscribe: (observer: any) => {
                mockObserver = observer;
                return { unsubscribe: mockUnsubscribe };
              },
            };
          },
        };
        return builder;
      },
    }),
  },
}));

jest.mock('@/hooks/useSettings', () => ({
  useSettings: () => ({ units: 'metric' }),
}));

jest.mock('@/database/services/UserMetricService', () => ({
  UserMetricService: {
    getLatest: jest.fn(),
    getMetricsHistory: jest.fn(),
  },
}));

jest.mock('@/utils/handleError', () => ({
  handleError: jest.fn(),
}));

describe('useUserMetrics reactivity and date filtering', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockQueryCalls.length = 0;
  });

  it('observes mutable metric columns via observeWithColumns in latest mode so in-place updates refresh', async () => {
    let weightValue = 80;
    jest.mocked(UserMetricService.getLatest).mockImplementation(async (type) => {
      if (type === 'weight') {
        return {
          getDecrypted: async () => ({ value: weightValue, unit: 'kg', date: 1000 }),
        } as never;
      }
      return null;
    });

    const { result, unmount } = renderHook(() => useUserMetrics({ mode: 'latest' }));

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect((result.current as { metrics: { weight?: number } | null }).metrics?.weight).toBe(80);
    expect(mockObserve).not.toHaveBeenCalled();
    expect(mockObserveWithColumns).toHaveBeenCalledWith([
      'value',
      'unit',
      'date',
      'updated_at',
      'deleted_at',
    ]);

    weightValue = 78.5;
    await act(async () => {
      mockObserver.next([]);
    });

    await waitFor(() =>
      expect((result.current as { metrics: { weight?: number } | null }).metrics?.weight).toBe(78.5)
    );

    unmount();
    expect(mockUnsubscribe).toHaveBeenCalledTimes(1);
  });

  it('observes mutable columns and filters dateRange on date (not created_at) in history mode', async () => {
    jest.mocked(UserMetricService.getMetricsHistory).mockResolvedValue([]);
    jest.mocked(UserMetricService.getLatest).mockResolvedValue(null);

    const dateRange = {
      startDate: new Date(2026, 0, 1).getTime(),
      endDate: new Date(2026, 0, 31).getTime(),
    };

    const { result } = renderHook(() =>
      useUserMetrics({
        mode: 'history',
        metricType: 'weight' as never,
        dateRange,
        enableReactivity: true,
        visible: true,
      })
    );

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(mockObserve).not.toHaveBeenCalled();
    expect(mockObserveWithColumns).toHaveBeenCalledWith([
      'value',
      'unit',
      'date',
      'updated_at',
      'deleted_at',
    ]);

    const serializedClauses = JSON.stringify(mockQueryCalls);
    expect(serializedClauses).toContain('"date"');
    expect(serializedClauses).not.toContain('"created_at"');
  });
});
