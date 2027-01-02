/**
 * @jest-environment jsdom
 */

import { act, renderHook, waitFor } from '@testing-library/react';

import { WorkoutAnalytics } from '@/database/services/WorkoutAnalytics';
import { WorkoutService } from '@/database/services/WorkoutService';
import { useWorkoutHistory } from '@/hooks/useWorkoutHistory';

type FakeWorkoutLog = {
  id: string;
  workoutName: string;
  startedAt: number;
  completedAt: number | null;
  caloriesBurned?: number;
  totalVolume?: number;
};

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

let subscribeNext: (val: FakeWorkoutLog[]) => void;
let unsubscribeFn: jest.Mock;

const createMockObservable = (initialEmit: FakeWorkoutLog[], shouldError = false) => {
  let errorHandler: ((e: unknown) => void) | undefined;
  return {
    subscribe: (handlers: {
      next: (v: FakeWorkoutLog[]) => void;
      error?: (e: unknown) => void;
    }) => {
      subscribeNext = handlers.next;
      errorHandler = handlers.error;
      if (shouldError && handlers.error) {
        setTimeout(() => handlers.error!(new Error('Observable error')), 0);
      } else {
        handlers.next(initialEmit);
      }
      unsubscribeFn = jest.fn();
      return { unsubscribe: unsubscribeFn };
    },
    triggerError: (error: Error) => {
      if (errorHandler) {
        errorHandler(error);
      }
    },
  };
};

const mockQuery = {
  observe: jest.fn(),
  extend: jest.fn().mockReturnThis(),
};

const mockCollection = {
  query: jest.fn(() => mockQuery),
};

jest.mock('../../utils/handleError', () => ({
  handleError: jest.fn(),
}));

jest.mock('../../database/database-instance', () => ({
  database: {
    get: jest.fn(() => mockCollection),
  },
}));

jest.mock('../../database/services/WorkoutService', () => ({
  WorkoutService: {
    getWorkoutHistory: jest.fn(),
    getWorkoutLogsByTemplate: jest.fn(),
  },
}));

jest.mock('../../database/services/WorkoutAnalytics', () => ({
  WorkoutAnalytics: {
    detectPersonalRecords: jest.fn(),
  },
}));

jest.mock('../../utils/workoutHistory', () => ({
  calculateDateRange: jest.fn((range: string) => {
    const endDate = Date.now();
    if (range === '30D') {
      const startDate = endDate - 30 * 24 * 60 * 60 * 1000;
      return { startDate, endDate };
    }
    if (range === '90D') {
      const startDate = endDate - 90 * 24 * 60 * 60 * 1000;
      return { startDate, endDate };
    }
    if (range === '1Y') {
      const startDate = endDate - 365 * 24 * 60 * 60 * 1000;
      return { startDate, endDate };
    }
    return undefined;
  }),
  processWorkouts: jest.fn(async (workouts: any[], filters: any, t: any, units: any) => {
    return workouts.map((w) => ({
      id: w.id,
      name: w.workoutName,
      date: new Date(w.startedAt).toLocaleDateString(),
      dateTimestamp: w.startedAt,
      iconBgColor: '#131314',
      iconBgOpacity: '#131314',
      icon: jest.fn(),
      prCount: null,
      stats: [
        { label: 'Volume', value: String(w.totalVolume ?? 0) },
        { label: 'Calories', value: String(w.caloriesBurned ?? 0) },
      ],
    }));
  }),
  groupWorkoutsByMonth: jest.fn((workouts: any[]) => {
    const grouped = new Map<string, any[]>();
    workouts.forEach((w) => {
      const d = new Date(w.dateTimestamp);
      const monthKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      if (!grouped.has(monthKey)) {
        grouped.set(monthKey, []);
      }
      grouped.get(monthKey)!.push(w);
    });

    return Array.from(grouped.entries()).map(([monthKey, wk]) => ({
      monthKey,
      month: monthKey,
      workouts: wk,
    }));
  }),
  mergeWorkoutSections: jest.fn((existing: any[], newWorkouts: any[]) => {
    const allWorkouts = [...existing.flatMap((s) => s.workouts), ...newWorkouts];
    const grouped = new Map<string, any[]>();
    allWorkouts.forEach((w) => {
      const d = new Date(w.dateTimestamp);
      const monthKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      if (!grouped.has(monthKey)) {
        grouped.set(monthKey, []);
      }
      grouped.get(monthKey)!.push(w);
    });

    return Array.from(grouped.entries()).map(([monthKey, wk]) => ({
      monthKey,
      month: monthKey,
      workouts: wk,
    }));
  }),
  filterWorkoutsBySearch: jest.fn((sections: any[], query: string) => {
    if (!query) {
      return sections;
    }
    return sections
      .map((section) => ({
        ...section,
        workouts: section.workouts.filter((w: any) =>
          w.name.toLowerCase().includes(query.toLowerCase())
        ),
      }))
      .filter((section) => section.workouts.length > 0);
  }),
}));

const mockI18n = { language: 'en-US' };
const mockTranslations: Record<string, string> = {
  'common.today': 'Today',
  'common.yesterday': 'Yesterday',
  'common.min': 'min',
  'common.kcal': 'kcal',
  'pastWorkoutHistory.stats.duration': 'Duration',
  'pastWorkoutHistory.stats.volume': 'Volume',
  'pastWorkoutHistory.stats.calories': 'Calories',
};
const mockT = (key: string) => mockTranslations[key] || key;
const mockTranslationResult = {
  i18n: mockI18n,
  t: mockT,
};

jest.mock('react-i18next', () => ({
  // `lang/lang.ts` loads for real further down the graph and calls
  // `i18n.use(initReactI18next)`, which throws on an undefined module.
  initReactI18next: jest.requireActual('react-i18next').initReactI18next,
  useTranslation: () => mockTranslationResult,
}));

const mockThemeValue = {
  colors: {
    background: {
      imageLight: '#d4b5a0',
    },
  },
};

jest.mock('../useTheme', () => ({
  useTheme: () => mockThemeValue,
}));

const mockSettingsValue = {
  units: 'metric' as const,
  weightUnit: 'kg' as const,
  heightUnit: 'cm' as const,
  energyUnit: 'kcal' as const,
  isLoading: false,
};

jest.mock('../useSettings', () => ({
  useSettings: () => mockSettingsValue,
}));

jest.mock('../../assets/musclog-icon-fallback.webp', () => 'mock-icon.png', { virtual: true });

describe('useWorkoutHistory', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockQuery.observe.mockReturnValue(createMockObservable([], false) as any);
    (WorkoutService.getWorkoutHistory as jest.Mock).mockResolvedValue([]);
    (WorkoutService.getWorkoutLogsByTemplate as jest.Mock).mockResolvedValue([]);
    (WorkoutAnalytics.detectPersonalRecords as jest.Mock).mockResolvedValue([]);
  });

  describe('templateId', () => {
    it('scopes every fetch to the template and lists all time by default', async () => {
      const { result } = renderHook(() =>
        useWorkoutHistory({ initialLimit: 5, groupByMonth: true, templateId: 'template-1' })
      );

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      expect(WorkoutService.getWorkoutLogsByTemplate).toHaveBeenCalledWith('template-1', {
        timeframe: undefined,
        limit: 5,
        offset: 0,
      });
      expect(WorkoutService.getWorkoutHistory).not.toHaveBeenCalled();
      expect((result.current as any).filters.dateRange).toBe('ALL');
    });

    it('pages through the same template, not through all sessions', async () => {
      (WorkoutService.getWorkoutLogsByTemplate as jest.Mock).mockResolvedValue([
        { id: 'w1', workoutName: 'A', startedAt: 1000, completedAt: 2000 },
      ]);
      const { result } = renderHook(() =>
        useWorkoutHistory({ initialLimit: 1, groupByMonth: true, templateId: 'template-1' })
      );
      await waitFor(() => expect(result.current.isLoading).toBe(false));

      expect(WorkoutService.getWorkoutLogsByTemplate).toHaveBeenCalledWith('template-1', {
        timeframe: undefined,
        limit: 1,
        offset: 1,
      });
    });

    it('starts the all-sessions list at the last 30 days', async () => {
      const { result } = renderHook(() => useWorkoutHistory({ groupByMonth: true }));
      await waitFor(() => expect(result.current.isLoading).toBe(false));

      expect((result.current as any).filters.dateRange).toBe('30D');
      expect(WorkoutService.getWorkoutLogsByTemplate).not.toHaveBeenCalled();
    });
  });

  describe('Flat mode (groupByMonth = false)', () => {
    it('returns empty workouts and isLoading false after first load when no workouts', async () => {
      (WorkoutService.getWorkoutHistory as jest.Mock).mockResolvedValue([]);

      const { result } = renderHook(() =>
        useWorkoutHistory({
          initialLimit: 2,
          groupByMonth: false,
        })
      );

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      expect('workouts' in result.current && result.current.workouts).toEqual([]);
      expect('sections' in result.current).toBe(false);
    });

    it('returns processed workouts with metadata when available', async () => {
      const now = Date.now();
      const oneHourAgo = now - 3600000;
      const mockWorkoutLogs = [
        {
          id: '1',
          workoutName: 'Push Day',
          startedAt: oneHourAgo,
          completedAt: now,
          caloriesBurned: 300,
        } as any,
      ];

      (WorkoutService.getWorkoutHistory as jest.Mock).mockResolvedValue(mockWorkoutLogs);
      (WorkoutAnalytics.detectPersonalRecords as jest.Mock).mockResolvedValue([
        { exerciseId: 'ex1', type: 'weight' },
      ]);

      const { result } = renderHook(() =>
        useWorkoutHistory({
          initialLimit: 2,
          groupByMonth: false,
        })
      );

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      if ('workouts' in result.current) {
        expect(result.current.workouts).toHaveLength(1);
        expect(result.current.workouts[0].name).toBe('Push Day');
        expect(result.current.workouts[0].calories).toBe(300);
        expect(result.current.workouts[0].prs).toBe(1);
        expect(result.current.workouts[0].duration).toBe('1h');
      }
    });

    it('respects initialLimit parameter', async () => {
      const now = Date.now();
      const mockWorkoutLogs = [
        { id: '1', workoutName: 'Workout 1', startedAt: now - 3600000, completedAt: now },
        { id: '2', workoutName: 'Workout 2', startedAt: now - 7200000, completedAt: now - 3600000 },
      ] as any;

      (WorkoutService.getWorkoutHistory as jest.Mock).mockResolvedValue(mockWorkoutLogs);
      (WorkoutAnalytics.detectPersonalRecords as jest.Mock).mockResolvedValue([]);

      const { result } = renderHook(() =>
        useWorkoutHistory({
          initialLimit: 2,
          groupByMonth: false,
        })
      );

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      if ('workouts' in result.current) {
        expect(result.current.workouts.length).toBe(2);
        expect(result.current.workouts[0].name).toBe('Workout 1');
        expect(result.current.workouts[1].name).toBe('Workout 2');
      }
    });

    it('formats duration correctly for workouts under 60 minutes', async () => {
      const now = Date.now();
      const thirtyMinutesAgo = now - 1800000;
      const mockWorkoutLogs = [
        {
          id: '1',
          workoutName: 'Quick Workout',
          startedAt: thirtyMinutesAgo,
          completedAt: now,
          caloriesBurned: 150,
        } as any,
      ];

      (WorkoutService.getWorkoutHistory as jest.Mock).mockResolvedValue(mockWorkoutLogs);
      (WorkoutAnalytics.detectPersonalRecords as jest.Mock).mockResolvedValue([]);

      const { result } = renderHook(() =>
        useWorkoutHistory({
          initialLimit: 2,
          groupByMonth: false,
        })
      );

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      if ('workouts' in result.current) {
        expect(result.current.workouts[0].duration).toBe('30m');
      }
    });

    it('handles workouts with no PRs', async () => {
      const now = Date.now();
      const mockWorkoutLogs = [
        {
          id: '1',
          workoutName: 'Workout',
          startedAt: now - 3600000,
          completedAt: now,
          caloriesBurned: 200,
        } as any,
      ];

      (WorkoutService.getWorkoutHistory as jest.Mock).mockResolvedValue(mockWorkoutLogs);
      (WorkoutAnalytics.detectPersonalRecords as jest.Mock).mockResolvedValue([]);

      const { result } = renderHook(() =>
        useWorkoutHistory({
          initialLimit: 2,
          groupByMonth: false,
        })
      );

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      if ('workouts' in result.current) {
        expect(result.current.workouts[0].prs).toBe(null);
      }
    });

    it('unsubscribes on unmount when reactivity is enabled', async () => {
      const { unmount } = renderHook(() =>
        useWorkoutHistory({
          initialLimit: 2,
          groupByMonth: false,
          enableReactivity: true,
        })
      );

      await waitFor(() => {
        expect(unsubscribeFn).toBeDefined();
      });

      unmount();
      expect(unsubscribeFn).toHaveBeenCalled();
    });
  });

  describe('Grouped mode (groupByMonth = true)', () => {
    it('updates an edited older session without closing history or dropping already loaded pages', async () => {
      const now = Date.now();
      const logs: FakeWorkoutLog[] = [
        { id: 'newer', workoutName: 'Push A', startedAt: now - 100, completedAt: now },
        {
          id: 'edited',
          workoutName: 'Push B',
          startedAt: now - 200,
          completedAt: now - 100,
          totalVolume: 108,
          caloriesBurned: 28,
        },
        { id: 'oldest', workoutName: 'Push C', startedAt: now - 300, completedAt: now - 200 },
      ];
      const fetch = jest.mocked(WorkoutService.getWorkoutHistory);
      fetch.mockImplementation(
        async (_range, limit, offset = 0) =>
          logs.slice(offset, offset + (limit ?? logs.length)).map((log) => ({ ...log })) as Awaited<
            ReturnType<typeof WorkoutService.getWorkoutHistory>
          >
      );

      const { result } = renderHook(() =>
        useWorkoutHistory({ initialLimit: 1, batchSize: 1, groupByMonth: true })
      );
      const rows = () => result.current.sections.flatMap((section) => section.workouts);

      await waitFor(() => expect(result.current.isLoading).toBe(false));
      await act(async () => result.current.loadMore());
      expect(rows().map((row) => row.id)).toEqual(['newer', 'edited']);
      expect(rows()[1].stats.map((stat) => stat.value)).toEqual(['108', '28']);

      logs[1] = { ...logs[1], totalVolume: 110, caloriesBurned: 30 };
      // Saving the older workout does not change the observed newest workout.
      act(() => result.current.refresh());

      await waitFor(() =>
        expect(rows()[1]?.stats.map((stat) => stat.value)).toEqual(['110', '30'])
      );
      expect(rows().map((row) => row.id)).toEqual(['newer', 'edited']);
      await act(async () => result.current.loadMore());
      expect(rows().map((row) => row.id)).toEqual(['newer', 'edited', 'oldest']);
    });

    it('keeps already-loaded pages when a later set save supersedes a pending refresh', async () => {
      const fetch = jest.mocked(WorkoutService.getWorkoutHistory);
      const now = Date.now();
      const earlier: FakeWorkoutLog = {
        id: 'earlier',
        workoutName: 'Earlier workout',
        startedAt: now - 100,
        completedAt: now,
      };
      const edited: FakeWorkoutLog = {
        id: 'edited',
        workoutName: 'Edited workout',
        startedAt: now - 200,
        completedAt: now - 100,
      };
      const logs = [earlier, edited];
      fetch.mockImplementation(
        async (_range, limit, offset = 0) =>
          logs.slice(offset, offset + (limit ?? logs.length)) as Awaited<
            ReturnType<typeof WorkoutService.getWorkoutHistory>
          >
      );

      const { result } = renderHook(() =>
        useWorkoutHistory({
          initialLimit: 1,
          batchSize: 1,
          groupByMonth: true,
          enableReactivity: false,
        })
      );
      const rows = () => result.current.sections.flatMap((section) => section.workouts);

      await waitFor(() => expect(result.current.isLoading).toBe(false));
      await act(async () => result.current.loadMore());
      expect(rows().map((row) => row.id)).toEqual(['earlier', 'edited']);

      const pending = deferred<Awaited<ReturnType<typeof WorkoutService.getWorkoutHistory>>>();
      fetch.mockClear().mockImplementationOnce(() => pending.promise);
      act(() => result.current.refresh());
      await waitFor(() => expect(fetch).toHaveBeenLastCalledWith(expect.anything(), 2, 0));
      expect(result.current.isLoading).toBe(false);
      expect(rows().map((row) => row.id)).toEqual(['earlier', 'edited']);

      logs[1] = { ...edited, caloriesBurned: 240 };
      act(() => result.current.refresh());
      await waitFor(() =>
        expect(rows()[1]?.stats.find((stat) => stat.label === 'Calories')?.value).toBe('240')
      );

      await act(async () => {
        pending.resolve([earlier, { ...edited, caloriesBurned: 220 }] as Awaited<
          ReturnType<typeof WorkoutService.getWorkoutHistory>
        >);
        await pending.promise;
      });
      expect(rows()[1]?.stats.find((stat) => stat.label === 'Calories')?.value).toBe('240');
    });

    it('returns empty sections when no workouts', async () => {
      (WorkoutService.getWorkoutHistory as jest.Mock).mockResolvedValue([]);

      const { result } = renderHook(() =>
        useWorkoutHistory({
          initialLimit: 5,
          groupByMonth: true,
          visible: true,
        })
      );

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      expect('sections' in result.current && result.current.sections).toEqual([]);
      expect('workouts' in result.current).toBe(false);
    });

    it('groups workouts by month', async () => {
      const now = Date.now();
      const oneMonthAgo = now - 30 * 24 * 60 * 60 * 1000;
      const mockWorkoutLogs = [
        {
          id: '1',
          workoutName: 'Workout 1',
          startedAt: now - 3600000,
          completedAt: now,
          totalVolume: 5000,
        },
        {
          id: '2',
          workoutName: 'Workout 2',
          startedAt: oneMonthAgo,
          completedAt: oneMonthAgo + 3600000,
          totalVolume: 4000,
        },
      ] as any;

      (WorkoutService.getWorkoutHistory as jest.Mock).mockResolvedValue(mockWorkoutLogs);
      (WorkoutAnalytics.detectPersonalRecords as jest.Mock).mockResolvedValue([]);

      const { result } = renderHook(() =>
        useWorkoutHistory({
          initialLimit: 5,
          groupByMonth: true,
          visible: true,
        })
      );

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      if ('sections' in result.current) {
        expect(result.current.sections.length).toBeGreaterThan(0);
      }
    });

    it('provides filter functions', async () => {
      (WorkoutService.getWorkoutHistory as jest.Mock).mockResolvedValue([]);

      const { result } = renderHook(() =>
        useWorkoutHistory({
          initialLimit: 5,
          groupByMonth: true,
          visible: true,
        })
      );

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      if ('sections' in result.current) {
        expect(typeof result.current.handleApplyFilters).toBe('function');
        expect(typeof result.current.handleClearFilters).toBe('function');
        expect(typeof result.current.setSearchQuery).toBe('function');
        expect(result.current.filters).toBeDefined();
        expect(result.current.searchQuery).toBeDefined();
      }
    });

    it('handles search query', async () => {
      const now = Date.now();
      const mockWorkoutLogs = [
        {
          id: '1',
          workoutName: 'Push Day',
          startedAt: now - 3600000,
          completedAt: now,
        },
        {
          id: '2',
          workoutName: 'Pull Day',
          startedAt: now - 7200000,
          completedAt: now - 3600000,
        },
      ] as any;

      (WorkoutService.getWorkoutHistory as jest.Mock).mockResolvedValue(mockWorkoutLogs);
      (WorkoutAnalytics.detectPersonalRecords as jest.Mock).mockResolvedValue([]);

      const { result } = renderHook(() =>
        useWorkoutHistory({
          initialLimit: 5,
          groupByMonth: true,
          visible: true,
        })
      );

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      if ('sections' in result.current) {
        act(() => {
          result.current.setSearchQuery('Push');
        });

        await waitFor(() => {
          expect(result.current.searchQuery).toBe('Push');
        });
      }
    });

    it('respects visible parameter', async () => {
      const { result } = renderHook(() =>
        useWorkoutHistory({
          initialLimit: 5,
          groupByMonth: true,
          visible: false,
        })
      );

      expect(result.current.isLoading).toBe(true);
    });
  });

  describe('Reactivity', () => {
    it('does not observe when enableReactivity is false', async () => {
      (WorkoutService.getWorkoutHistory as jest.Mock).mockResolvedValue([]);

      renderHook(() =>
        useWorkoutHistory({
          initialLimit: 2,
          groupByMonth: false,
          enableReactivity: false,
        })
      );

      await waitFor(() => {
        expect(WorkoutService.getWorkoutHistory).toHaveBeenCalled();
      });
    });

    it('handles error in reactivity subscription', async () => {
      const consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation();
      (WorkoutService.getWorkoutHistory as jest.Mock).mockResolvedValue([]);

      let errorHandler: ((e: unknown) => void) | undefined;
      const mockObservable = {
        subscribe: (handlers: {
          next: (v: FakeWorkoutLog[]) => void;
          error?: (e: unknown) => void;
        }) => {
          subscribeNext = handlers.next;
          errorHandler = handlers.error;
          handlers.next([]);
          unsubscribeFn = jest.fn();
          return { unsubscribe: unsubscribeFn };
        },
      };
      mockQuery.observe.mockReturnValue(mockObservable as any);

      renderHook(() =>
        useWorkoutHistory({
          initialLimit: 2,
          groupByMonth: false,
          enableReactivity: true,
        })
      );

      await waitFor(() => {
        expect(mockQuery.observe).toHaveBeenCalled();
        expect(errorHandler).toBeDefined();
      });

      const testError = new Error('Observable subscription error');
      if (errorHandler) {
        errorHandler(testError);
      }

      await waitFor(() => {
        expect(consoleErrorSpy).toHaveBeenCalledWith('Error observing workout history:', testError);
      });

      expect(WorkoutService.getWorkoutHistory).toHaveBeenCalled();

      consoleErrorSpy.mockRestore();
    });
  });

  describe('Date formatting', () => {
    // The clock is pinned because the hook's `isThisWeek` uses date-fns' default
    // Sunday-start week: run on a Sunday, Monday or Tuesday there is no "earlier this
    // week" day that isn't also today or yesterday, so a relative "N days ago" fixture
    // formats as "Aug 3" / "Yesterday" instead of a weekday name. Thursday has one.
    // Only `Date` is faked — the timers stay real so `waitFor` behaves normally.
    const FIXED_NOW = new Date(2026, 7, 6, 12, 0, 0, 0);

    beforeAll(() => {
      jest.useFakeTimers({
        doNotFake: [
          'cancelAnimationFrame',
          'cancelIdleCallback',
          'clearImmediate',
          'clearInterval',
          'clearTimeout',
          'hrtime',
          'nextTick',
          'performance',
          'queueMicrotask',
          'requestAnimationFrame',
          'requestIdleCallback',
          'setImmediate',
          'setInterval',
          'setTimeout',
        ],
        now: FIXED_NOW,
      });
    });

    afterAll(() => {
      jest.useRealTimers();
    });

    it('formats today date correctly', async () => {
      const today = new Date();
      today.setHours(12, 0, 0, 0);
      const todayTimestamp = today.getTime();

      const mockWorkoutLogs = [
        {
          id: '1',
          workoutName: 'Today Workout',
          startedAt: todayTimestamp - 3600000,
          completedAt: todayTimestamp,
          caloriesBurned: 200,
        } as any,
      ];

      (WorkoutService.getWorkoutHistory as jest.Mock).mockResolvedValue(mockWorkoutLogs);
      (WorkoutAnalytics.detectPersonalRecords as jest.Mock).mockResolvedValue([]);

      const { result } = renderHook(() =>
        useWorkoutHistory({
          initialLimit: 2,
          groupByMonth: false,
        })
      );

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      if ('workouts' in result.current) {
        expect(result.current.workouts[0].date).toBe('Today');
      }
    });

    it('formats this week date correctly', async () => {
      const thisWeekDate = new Date(2026, 7, 3, 12, 0, 0, 0);
      const thisWeekTimestamp = thisWeekDate.getTime();

      const mockWorkoutLogs = [
        {
          id: '1',
          workoutName: 'This Week Workout',
          startedAt: thisWeekTimestamp - 3600000,
          completedAt: thisWeekTimestamp,
          caloriesBurned: 200,
        } as any,
      ];

      (WorkoutService.getWorkoutHistory as jest.Mock).mockResolvedValue(mockWorkoutLogs);
      (WorkoutAnalytics.detectPersonalRecords as jest.Mock).mockResolvedValue([]);

      const { result } = renderHook(() =>
        useWorkoutHistory({
          initialLimit: 2,
          groupByMonth: false,
        })
      );

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      if ('workouts' in result.current) {
        expect(result.current.workouts[0].date).toMatch(
          /^(Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday)$/
        );
      }
    });

    it('formats older dates correctly', async () => {
      const olderDate = new Date();
      olderDate.setDate(olderDate.getDate() - 10);
      const olderTimestamp = olderDate.getTime();

      const mockWorkoutLogs = [
        {
          id: '1',
          workoutName: 'Older Workout',
          startedAt: olderTimestamp - 3600000,
          completedAt: olderTimestamp,
          caloriesBurned: 200,
        } as any,
      ];

      (WorkoutService.getWorkoutHistory as jest.Mock).mockResolvedValue(mockWorkoutLogs);
      (WorkoutAnalytics.detectPersonalRecords as jest.Mock).mockResolvedValue([]);

      const { result } = renderHook(() =>
        useWorkoutHistory({
          initialLimit: 2,
          groupByMonth: false,
        })
      );

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      if ('workouts' in result.current) {
        expect(result.current.workouts[0].date).toMatch(/^[A-Za-z]{3} \d{1,2}$/);
      }
    });
  });

  describe('Error handling', () => {
    it('handles error in loadInitialWorkouts for flat mode', async () => {
      const consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation();
      (WorkoutService.getWorkoutHistory as jest.Mock).mockRejectedValue(new Error('Network error'));

      const { result } = renderHook(() =>
        useWorkoutHistory({
          initialLimit: 2,
          groupByMonth: false,
        })
      );

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      if ('workouts' in result.current) {
        expect(result.current.workouts).toEqual([]);
        expect(result.current.hasMore).toBe(false);
      }
      expect(consoleErrorSpy).toHaveBeenCalledWith(
        'Error loading workout history:',
        expect.any(Error)
      );

      consoleErrorSpy.mockRestore();
    });

    it('handles error in loadInitialWorkouts for grouped mode', async () => {
      const consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation();
      (WorkoutService.getWorkoutHistory as jest.Mock).mockRejectedValue(new Error('Network error'));

      const { result } = renderHook(() =>
        useWorkoutHistory({
          initialLimit: 5,
          groupByMonth: true,
          visible: true,
        })
      );

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      if ('sections' in result.current) {
        expect(result.current.sections).toEqual([]);
        expect(result.current.hasMore).toBe(false);
      }
      expect(consoleErrorSpy).toHaveBeenCalledWith(
        'Error loading workout history:',
        expect.any(Error)
      );

      consoleErrorSpy.mockRestore();
    });
  });

  describe('Pagination (loadMore)', () => {
    describe('Early return conditions', () => {
      it('returns early when visible is false', async () => {
        const { result } = renderHook(() =>
          useWorkoutHistory({
            initialLimit: 2,
            batchSize: 2,
            groupByMonth: false,
            visible: false,
          })
        );

        expect(result.current.isLoading).toBe(true);

        if ('workouts' in result.current) {
          const initialCallCount = (WorkoutService.getWorkoutHistory as jest.Mock).mock.calls
            .length;

          await act(async () => {
            await result.current.loadMore();
          });

          expect(WorkoutService.getWorkoutHistory).toHaveBeenCalledTimes(initialCallCount);
        }
      });
    });
  });

  describe('Initial load hasMore check', () => {
    it('sets hasMore to false when initial load returns fewer than initialLimit', async () => {
      const now = Date.now();
      const mockWorkoutLogs = [
        { id: '1', workoutName: 'Workout 1', startedAt: now - 3600000, completedAt: now },
      ] as any;

      (WorkoutService.getWorkoutHistory as jest.Mock).mockResolvedValue(mockWorkoutLogs);
      (WorkoutAnalytics.detectPersonalRecords as jest.Mock).mockResolvedValue([]);

      const { result } = renderHook(() =>
        useWorkoutHistory({
          initialLimit: 2,
          groupByMonth: false,
        })
      );

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
        expect(result.current.hasMore).toBe(false);
      });
    });

    it('sets hasMore to false when initial load equals initialLimit and next batch is empty', async () => {
      const now = Date.now();
      const initialWorkouts = [
        { id: '1', workoutName: 'Workout 1', startedAt: now - 3600000, completedAt: now },
        { id: '2', workoutName: 'Workout 2', startedAt: now - 7200000, completedAt: now - 3600000 },
      ] as any;

      (WorkoutService.getWorkoutHistory as jest.Mock)
        .mockResolvedValueOnce(initialWorkouts)
        .mockResolvedValueOnce([]);

      (WorkoutAnalytics.detectPersonalRecords as jest.Mock).mockResolvedValue([]);

      const { result } = renderHook(() =>
        useWorkoutHistory({
          initialLimit: 2,
          groupByMonth: false,
        })
      );

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
        expect(result.current.hasMore).toBe(false);
      });
    });
  });

  describe('Filter handling', () => {
    it('applies filters correctly', async () => {
      (WorkoutService.getWorkoutHistory as jest.Mock).mockResolvedValue([]);

      const { result } = renderHook(() =>
        useWorkoutHistory({
          initialLimit: 5,
          groupByMonth: true,
          visible: true,
        })
      );

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      if ('sections' in result.current) {
        const initialFilters = result.current.filters;

        act(() => {
          result.current.handleApplyFilters({
            workoutType: 'strength',
            dateRange: '30D',
            minDuration: 30,
          });
        });

        await waitFor(() => {
          expect(result.current.filters.workoutType).toBe('strength');
          expect(result.current.filters.dateRange).toBe('30D');
          expect(result.current.filters.minDuration).toBe(30);
          expect(result.current.filters.muscleGroups).toEqual(initialFilters.muscleGroups);
        });
      }
    });

    it('clears filters correctly', async () => {
      (WorkoutService.getWorkoutHistory as jest.Mock).mockResolvedValue([]);

      const { result } = renderHook(() =>
        useWorkoutHistory({
          initialLimit: 5,
          groupByMonth: true,
          visible: true,
        })
      );

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      if ('sections' in result.current) {
        act(() => {
          result.current.handleApplyFilters({
            workoutType: 'strength',
            dateRange: '30D',
            minDuration: 30,
            muscleGroups: ['chest'],
          });
        });

        await waitFor(() => {
          expect(result.current.filters.workoutType).toBe('strength');
        });

        act(() => {
          result.current.handleClearFilters();
        });

        await waitFor(() => {
          expect(result.current.filters).toEqual({
            workoutType: 'all',
            dateRange: '30D',
            muscleGroups: [],
            minDuration: 0,
          });
        });
      }
    });

    it('handles partial filter updates', async () => {
      (WorkoutService.getWorkoutHistory as jest.Mock).mockResolvedValue([]);

      const { result } = renderHook(() =>
        useWorkoutHistory({
          initialLimit: 5,
          groupByMonth: true,
          visible: true,
        })
      );

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      if ('sections' in result.current) {
        const initialFilters = { ...result.current.filters };

        act(() => {
          result.current.handleApplyFilters({
            workoutType: 'cardio',
          });
        });

        await waitFor(() => {
          expect(result.current.filters.workoutType).toBe('cardio');
          expect(result.current.filters.dateRange).toBe(initialFilters.dateRange);
          expect(result.current.filters.muscleGroups).toEqual(initialFilters.muscleGroups);
          expect(result.current.filters.minDuration).toBe(initialFilters.minDuration);
        });
      }
    });

    it('triggers reload when workoutType filter changes', async () => {
      const now = Date.now();
      const initialWorkouts = [
        { id: '1', workoutName: 'Workout 1', startedAt: now - 3600000, completedAt: now },
      ] as any;
      const filteredWorkouts = [
        {
          id: '2',
          workoutName: 'Strength Workout',
          startedAt: now - 7200000,
          completedAt: now - 3600000,
        },
      ] as any;

      (WorkoutService.getWorkoutHistory as jest.Mock)
        .mockResolvedValueOnce(initialWorkouts)
        .mockResolvedValueOnce([])
        .mockResolvedValueOnce(filteredWorkouts)
        .mockResolvedValueOnce([]);

      (WorkoutAnalytics.detectPersonalRecords as jest.Mock).mockResolvedValue([]);

      const { result } = renderHook(() =>
        useWorkoutHistory({
          initialLimit: 5,
          groupByMonth: true,
          visible: true,
        })
      );

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      if ('sections' in result.current) {
        act(() => {
          result.current.handleApplyFilters({
            workoutType: 'strength',
          });
        });

        await waitFor(() => {
          expect(result.current.isLoading).toBe(false);
          expect(result.current.filters.workoutType).toBe('strength');
        });
      }
    });

    it('uses dateRange 90D when filter is set to 90D', async () => {
      const { calculateDateRange } = require('../../utils/workoutHistory');
      const now = Date.now();
      const mockWorkouts = [
        { id: '1', workoutName: 'Workout 1', startedAt: now - 3600000, completedAt: now },
      ] as any;

      (WorkoutService.getWorkoutHistory as jest.Mock).mockResolvedValue(mockWorkouts);
      (WorkoutAnalytics.detectPersonalRecords as jest.Mock).mockResolvedValue([]);

      const { result } = renderHook(() =>
        useWorkoutHistory({
          initialLimit: 5,
          groupByMonth: true,
          visible: true,
        })
      );

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      if ('sections' in result.current) {
        act(() => {
          result.current.handleApplyFilters({
            dateRange: '90D',
          });
        });

        await waitFor(() => {
          expect(result.current.isLoading).toBe(false);
          expect(calculateDateRange).toHaveBeenCalledWith('90D');
        });
      }
    });

    it('uses dateRange 1Y when filter is set to 1Y', async () => {
      const { calculateDateRange } = require('../../utils/workoutHistory');
      const now = Date.now();
      const mockWorkouts = [
        { id: '1', workoutName: 'Workout 1', startedAt: now - 3600000, completedAt: now },
      ] as any;

      (WorkoutService.getWorkoutHistory as jest.Mock).mockResolvedValue(mockWorkouts);
      (WorkoutAnalytics.detectPersonalRecords as jest.Mock).mockResolvedValue([]);

      const { result } = renderHook(() =>
        useWorkoutHistory({
          initialLimit: 5,
          groupByMonth: true,
          visible: true,
        })
      );

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      if ('sections' in result.current) {
        act(() => {
          result.current.handleApplyFilters({
            dateRange: '1Y',
          });
        });

        await waitFor(() => {
          expect(result.current.isLoading).toBe(false);
          expect(calculateDateRange).toHaveBeenCalledWith('1Y');
        });
      }
    });
  });

  describe('Edge cases', () => {
    it('handles empty workout processing in grouped mode', async () => {
      const { processWorkouts } = require('../../utils/workoutHistory');
      const now = Date.now();
      const mockWorkouts = [
        { id: '1', workoutName: 'Workout 1', startedAt: now - 3600000, completedAt: now },
      ] as any;

      (processWorkouts as jest.Mock).mockResolvedValueOnce([]);

      (WorkoutService.getWorkoutHistory as jest.Mock)
        .mockResolvedValueOnce(mockWorkouts)
        .mockResolvedValueOnce([]);

      (WorkoutAnalytics.detectPersonalRecords as jest.Mock).mockResolvedValue([]);

      const { result } = renderHook(() =>
        useWorkoutHistory({
          initialLimit: 5,
          groupByMonth: true,
          visible: true,
        })
      );

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      if ('sections' in result.current) {
        expect(result.current.sections).toEqual([]);
      }
    });

    it('handles workout without completedAt', async () => {
      const now = Date.now();
      const mockWorkoutLogs = [
        {
          id: '1',
          workoutName: 'Incomplete Workout',
          startedAt: now - 3600000,
          completedAt: null,
          caloriesBurned: 0,
        } as any,
      ];

      (WorkoutService.getWorkoutHistory as jest.Mock).mockResolvedValue(mockWorkoutLogs);
      (WorkoutAnalytics.detectPersonalRecords as jest.Mock).mockResolvedValue([]);

      const { result } = renderHook(() =>
        useWorkoutHistory({
          initialLimit: 2,
          groupByMonth: false,
        })
      );

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      if ('workouts' in result.current) {
        expect(result.current.workouts).toHaveLength(1);
        expect(result.current.workouts[0].name).toBe('Incomplete Workout');
        expect(result.current.workouts[0].duration).toBe('0m');
        expect(result.current.workouts[0].date).toBeDefined();
      }
    });

    it('handles workout with neither startedAt nor completedAt', async () => {
      const mockWorkoutLogs = [
        {
          id: '1',
          workoutName: 'No Date Workout',
          startedAt: null,
          completedAt: null,
          caloriesBurned: 0,
        } as any,
      ];

      (WorkoutService.getWorkoutHistory as jest.Mock).mockResolvedValue(mockWorkoutLogs);
      (WorkoutAnalytics.detectPersonalRecords as jest.Mock).mockResolvedValue([]);

      const { result } = renderHook(() =>
        useWorkoutHistory({
          initialLimit: 2,
          groupByMonth: false,
        })
      );

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      if ('workouts' in result.current) {
        expect(result.current.workouts).toHaveLength(1);
        expect(result.current.workouts[0].name).toBe('No Date Workout');
        expect(result.current.workouts[0].duration).toBe('0m');
        expect(result.current.workouts[0].date).toBeDefined();
      }
    });
  });

  describe('Race and duplicate-load guards', () => {
    const makeLog = (id: string, name: string, ts = 1_700_000_000_000) =>
      ({
        id,
        workoutName: name,
        startedAt: ts - 3600000,
        completedAt: ts,
        caloriesBurned: 200,
      }) as any;

    it('ignores an older initial load that resolves after a newer filter change', async () => {
      (WorkoutService.getWorkoutHistory as jest.Mock).mockReset().mockResolvedValue([]);
      (WorkoutService.getWorkoutLogsByTemplate as jest.Mock).mockReset().mockResolvedValue([]);
      const firstLoad = deferred<any[]>();

      (WorkoutService.getWorkoutHistory as jest.Mock)
        .mockImplementationOnce(() => firstLoad.promise)
        .mockResolvedValue([]);

      const { result, rerender } = renderHook(
        ({ templateId }: { templateId?: string }) =>
          useWorkoutHistory({
            initialLimit: 5,
            groupByMonth: false,
            enableReactivity: false,
            templateId,
          }),
        { initialProps: { templateId: undefined as string | undefined } }
      );

      await waitFor(() => expect(WorkoutService.getWorkoutHistory).toHaveBeenCalledTimes(1));

      const templateLoad = deferred<any[]>();
      (WorkoutService.getWorkoutLogsByTemplate as jest.Mock).mockImplementationOnce(
        () => templateLoad.promise
      );

      rerender({ templateId: 'tpl-2' });

      await waitFor(() => expect(WorkoutService.getWorkoutLogsByTemplate).toHaveBeenCalledTimes(1));

      await act(async () => {
        templateLoad.resolve([makeLog('t2', 'Template Two')]);
        await templateLoad.promise;
      });

      await waitFor(() => expect(result.current.isLoading).toBe(false));
      if ('workouts' in result.current) {
        expect(result.current.workouts.map((w) => w.id)).toEqual(['t2']);
      }

      await act(async () => {
        firstLoad.resolve([makeLog('old', 'Old All Workout')]);
        await firstLoad.promise;
      });

      if ('workouts' in result.current) {
        expect(result.current.workouts.map((w) => w.id)).toEqual(['t2']);
      }
      expect(result.current.isLoading).toBe(false);
    });

    it('does not append stale loadMore rows after a filter change and unblocks loadMore', async () => {
      (WorkoutService.getWorkoutHistory as jest.Mock).mockReset().mockResolvedValue([]);
      const stalePage2 = deferred<any[]>();
      const newPage1 = [makeLog('s1', 'Strength 1'), makeLog('s2', 'Strength 2')];
      const newPage2 = [makeLog('s3', 'Strength 3')];

      (WorkoutService.getWorkoutHistory as jest.Mock)
        // initial grouped mount (both effects run when groupByMonth=true and enableReactivity=false;
        // the first request is superseded before calling lookahead)
        .mockResolvedValueOnce([makeLog('a1', 'All 1'), makeLog('a2', 'All 2')])
        .mockResolvedValueOnce([makeLog('a1', 'All 1'), makeLog('a2', 'All 2')])
        .mockResolvedValueOnce([makeLog('a3', 'All 3')]) // lookahead
        // stale loadMore
        .mockImplementationOnce(() => stalePage2.promise)
        // filter change reload (both effects run; first request is superseded before lookahead)
        .mockResolvedValueOnce(newPage1)
        .mockResolvedValueOnce(newPage1)
        .mockResolvedValueOnce(newPage2) // lookahead
        // subsequent loadMore on new filter
        .mockResolvedValueOnce(newPage2);

      const { result } = renderHook(() =>
        useWorkoutHistory({
          initialLimit: 2,
          batchSize: 2,
          groupByMonth: true,
          enableReactivity: false,
        })
      );

      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(result.current.hasMore).toBe(true);

      let staleLoadMore!: Promise<void>;
      act(() => {
        staleLoadMore = result.current.loadMore();
      });

      await waitFor(() =>
        expect(WorkoutService.getWorkoutHistory).toHaveBeenCalledWith(expect.anything(), 2, 2)
      );

      act(() => {
        if ('handleApplyFilters' in result.current) {
          result.current.handleApplyFilters({ workoutType: 'strength' });
        }
      });

      await waitFor(() => expect(result.current.isLoading).toBe(false));
      if ('sections' in result.current) {
        const ids = result.current.sections.flatMap((s) => s.workouts.map((w) => w.id));
        expect(ids).toEqual(['s1', 's2']);
      }

      await act(async () => {
        stalePage2.resolve([makeLog('stale-1', 'Stale Row')]);
        await staleLoadMore;
      });

      if ('sections' in result.current) {
        const ids = result.current.sections.flatMap((s) => s.workouts.map((w) => w.id));
        expect(ids).toEqual(['s1', 's2']);
      }
      expect(result.current.isLoadingMore).toBe(false);

      await act(async () => {
        await result.current.loadMore();
      });

      if ('sections' in result.current) {
        const ids = result.current.sections.flatMap((s) => s.workouts.map((w) => w.id));
        expect(ids).toEqual(['s1', 's2', 's3']);
      }
    });

    it('fetches once and avoids duplicate rows when loadMore is called twice synchronously', async () => {
      (WorkoutService.getWorkoutHistory as jest.Mock).mockReset().mockResolvedValue([]);
      const page2 = deferred<any[]>();

      (WorkoutService.getWorkoutHistory as jest.Mock)
        .mockResolvedValueOnce([makeLog('w1', 'W1'), makeLog('w2', 'W2')])
        .mockResolvedValueOnce([makeLog('w3', 'W3')]) // lookahead
        .mockImplementationOnce(() => page2.promise);

      const { result } = renderHook(() =>
        useWorkoutHistory({
          initialLimit: 2,
          batchSize: 2,
          groupByMonth: false,
          enableReactivity: false,
        })
      );

      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(result.current.hasMore).toBe(true);

      const callsBefore = (WorkoutService.getWorkoutHistory as jest.Mock).mock.calls.length;

      let call1!: Promise<void>;
      let call2!: Promise<void>;
      act(() => {
        call1 = result.current.loadMore();
        call2 = result.current.loadMore();
      });

      await waitFor(() =>
        expect(WorkoutService.getWorkoutHistory).toHaveBeenCalledTimes(callsBefore + 1)
      );

      await act(async () => {
        page2.resolve([makeLog('w3', 'W3')]);
        await Promise.all([call1, call2]);
      });

      expect(WorkoutService.getWorkoutHistory).toHaveBeenCalledTimes(callsBefore + 1);
      if ('workouts' in result.current) {
        expect(result.current.workouts.map((w) => w.id)).toEqual(['w1', 'w2', 'w3']);
      }
      expect(result.current.isLoadingMore).toBe(false);
    });
  });

  describe('filtered history pagination', () => {
    const makeLog = (id: string, name: string, ts = 1_700_000_000_000) =>
      ({
        id,
        workoutName: name,
        startedAt: ts - 3600000,
        completedAt: ts,
        caloriesBurned: 200,
      }) as any;

    it('continues past an initial batch with no filter matches', async () => {
      const { processWorkouts } = require('../../utils/workoutHistory');
      processWorkouts.mockImplementation(async (logs: any[], filters: any) =>
        logs
          .filter((log) => filters.workoutType === 'all' || log.workoutName.startsWith('Strength'))
          .map((w) => ({ id: w.id, name: w.workoutName, dateTimestamp: w.startedAt, stats: [] }))
      );
      (WorkoutService.getWorkoutHistory as jest.Mock)
        .mockResolvedValueOnce([makeLog('c1', 'Run 1'), makeLog('c2', 'Run 2')])
        .mockResolvedValueOnce([makeLog('c1', 'Run 1'), makeLog('c2', 'Run 2')])
        .mockResolvedValueOnce([makeLog('c3', 'Run 3')])
        .mockResolvedValueOnce([makeLog('s1', 'Strength 1')])
        .mockResolvedValueOnce([]);

      const { result } = renderHook(() =>
        useWorkoutHistory({
          initialLimit: 2,
          batchSize: 2,
          groupByMonth: true,
          enableReactivity: false,
          filters: { workoutType: 'strength', dateRange: 'ALL', muscleGroups: [], minDuration: 0 },
        })
      );

      await waitFor(() => expect(result.current.isLoading).toBe(false));
      await waitFor(() =>
        expect(result.current.sections.flatMap((s) => s.workouts).map((w) => w.id)).toEqual(['s1'])
      );
      expect(WorkoutService.getWorkoutHistory).toHaveBeenCalledWith(undefined, 2, 2);
    });

    it('finds a search match beyond the first two pages and restores loaded rows when cleared', async () => {
      const { processWorkouts } = require('../../utils/workoutHistory');
      processWorkouts.mockImplementation(async (logs: any[]) =>
        logs.map((w) => ({ id: w.id, name: w.workoutName, dateTimestamp: w.startedAt, stats: [] }))
      );
      const firstPage = [makeLog('w1', 'Run 1'), makeLog('w2', 'Run 2')];
      const secondPage = [makeLog('w3', 'Run 3'), makeLog('w4', 'Run 4')];
      const target = [makeLog('target', 'Push Day')];
      (WorkoutService.getWorkoutHistory as jest.Mock)
        .mockResolvedValueOnce(firstPage)
        .mockResolvedValueOnce(firstPage)
        .mockResolvedValueOnce(secondPage) // initial lookahead
        .mockResolvedValueOnce(secondPage) // search page 2
        .mockResolvedValueOnce(target) // page 3 lookahead
        .mockResolvedValueOnce(target) // search page 3
        .mockResolvedValueOnce([]);

      const { result } = renderHook(() =>
        useWorkoutHistory({
          initialLimit: 2,
          batchSize: 2,
          groupByMonth: true,
          enableReactivity: false,
          filters: { workoutType: 'all', dateRange: 'ALL', muscleGroups: [], minDuration: 0 },
        })
      );

      await waitFor(() => expect(result.current.isLoading).toBe(false));
      if (!('sections' in result.current)) throw new Error('Expected grouped history');
      act(() => result.current.setSearchQuery('Push Day'));
      await waitFor(() => {
        if ('sections' in result.current) {
          expect(
            result.current.sections.flatMap((section) => section.workouts).map((w) => w.id)
          ).toEqual(['target']);
        }
      });

      act(() => {
        if ('setSearchQuery' in result.current) result.current.setSearchQuery('');
      });
      await waitFor(() => {
        if ('sections' in result.current) {
          expect(
            result.current.sections.flatMap((section) => section.workouts).map((w) => w.id)
          ).toContain('target');
        }
      });
    });
  });
});
