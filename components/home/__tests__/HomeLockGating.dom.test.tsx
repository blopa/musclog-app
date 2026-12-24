/**
 * @jest-environment jsdom
 */

import { act, fireEvent, render, renderHook } from '@testing-library/react';
import * as ExpoLinking from 'expo-linking';
import type { ReactNode } from 'react';
import { AppState } from 'react-native';

import { HomeHeatmaps } from '@/components/home/HomeHeatmaps';
import { HomeModals } from '@/components/home/HomeModals';
import { useHomeShell } from '@/components/home/useHomeShell';
import type { AppLockScope } from '@/constants/settings';

const mockOpenCamera = jest.fn();
const mockNavigate = jest.fn();
const mockUnlock = jest.fn<Promise<boolean>, []>();
let mockLockedScopes = new Set<AppLockScope>();
let mockLockPending = false;
let mockHeatmapSettings = { homeHeatmaps: 'both', homeHeatmapLayout: 'stacked' };
let mockUrlListener: ((event: { url: string }) => void) | null = null;
let mockAppStateListener: ((state: string) => void) | null = null;

jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
  initReactI18next: { type: '3rdParty', init: () => undefined },
}));

jest.mock('lucide-react-native', () => ({
  Dumbbell: () => null,
  Utensils: () => null,
}));

jest.mock('react-native', () => ({
  Platform: { OS: 'ios', select: (obj: Record<string, unknown>) => obj.ios ?? obj.default },
  Appearance: {
    getColorScheme: () => 'light',
    addChangeListener: () => ({ remove: jest.fn() }),
  },
  View: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  AppState: {
    addEventListener: jest.fn((_type: string, cb: (state: string) => void) => {
      mockAppStateListener = cb;
      return { remove: jest.fn() };
    }),
  },
}));

jest.mock('expo-router', () => ({
  useRouter: () => ({ navigate: mockNavigate }),
  useRootNavigationState: () => ({ key: 'root-key' }),
}));

jest.mock('expo-linking', () => ({
  parse: (url: string) => {
    const parsed = new URL(url, 'https://musclog.app');
    return {
      queryParams: Object.fromEntries(parsed.searchParams.entries()),
    };
  },
  addEventListener: jest.fn((_type: string, cb: (event: { url: string }) => void) => {
    mockUrlListener = cb;
    return { remove: jest.fn() };
  }),
}));

jest.mock('@/context/AppLockContext', () => ({
  useAppLock: () => ({
    isLocked: (scope: AppLockScope) => mockLockPending || mockLockedScopes.has(scope),
    pending: mockLockPending,
    unlock: mockUnlock,
    runWhenUnlocked: (scope: AppLockScope, action: () => void) => {
      if (mockLockPending || mockLockedScopes.has(scope)) {
        void mockUnlock().then((ok: boolean) => {
          if (ok) {
            action();
          }
        });
        return;
      }

      action();
    },
  }),
}));

jest.mock('@/context/SmartCameraContext', () => ({
  useSmartCamera: () => ({ openCamera: mockOpenCamera }),
}));

jest.mock('@/context/SurfaceColorContext', () => ({
  SurfaceColorProvider: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));

jest.mock('@/hooks/useTheme', () => ({
  useTheme: () => ({ colors: { background: { card: '#fff' } } }),
}));

jest.mock('@/hooks/useSettings', () => ({
  useSettings: () => ({
    trackingFocus: 'both',
    homeSummaryCard: 'daily_summary',
    showHomeSteps: false,
    isAiConfigured: false,
    isAiMealPhotoEnabled: false,
    ...mockHeatmapSettings,
  }),
}));

jest.mock('@/hooks/useActivityHeatmapDays', () => ({
  useActivityHeatmapDays: (source: string) => [
    { date: '2026-01-01', value: source === 'workouts' ? 1 : 2 },
  ],
}));

jest.mock('@/components/cards/GenericCard', () => ({
  GenericCard: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));

jest.mock('@/components/charts/ActivityHeatmap', () => ({
  ActivityHeatmap: ({ title }: { title: string }) => <div data-testid={`heatmap-${title}`} />,
}));

jest.mock('@/components/charts/ActivityDayGrid', () => ({
  ActivityDayGrid: ({ title }: { title: string }) => <div data-testid={`grid-${title}`} />,
}));

jest.mock('@/components/charts/ActivityHeatmapStrip', () => ({
  ActivityHeatmapStrip: ({ rows }: { rows: { key: string }[] }) => (
    <div data-testid="strip" data-keys={rows.map((r) => r.key).join(',')} />
  ),
}));

jest.mock('@/components/CameraView', () => ({ useHasCamera: () => true }));
jest.mock('@/components/DailySummaryBottomMenu', () => ({
  DailySummaryBottomMenu: ({ visible }: { visible: boolean }) =>
    visible ? <div data-testid="daily-menu-modal" /> : null,
}));
jest.mock('@/components/modals/AddFoodModal', () => ({
  AddFoodModal: ({
    visible,
    onMyMealsPress,
    onClose,
  }: {
    visible: boolean;
    onMyMealsPress?: (type: 'lunch') => void;
    onClose: () => void;
  }) =>
    visible ? (
      <div data-testid="add-food-modal">
        <button
          type="button"
          onClick={() => {
            onMyMealsPress?.('lunch');
            onClose();
          }}
        >
          My meals
        </button>
      </div>
    ) : null,
}));
jest.mock('@/components/modals/CreateCustomFoodModal', () => ({
  __esModule: true,
  default: () => null,
}));
jest.mock('@/components/modals/FoodMealDetailsModal', () => ({
  FoodMealDetailsModal: () => null,
}));
jest.mock('@/components/modals/FoodSearchModal', () => ({ FoodSearchModal: () => null }));
jest.mock('@/components/modals/GoalsManagementModal', () => ({
  __esModule: true,
  default: () => null,
}));
jest.mock('@/components/modals/LogCardioModal', () => ({
  LogCardioModal: ({ visible }: { visible: boolean }) =>
    visible ? <div data-testid="log-cardio-modal" /> : null,
}));
jest.mock('@/components/modals/MyMealsModal', () => ({
  __esModule: true,
  default: ({ visible, initialMealType }: { visible: boolean; initialMealType?: string }) =>
    visible ? <div data-testid="my-meals-modal">{initialMealType ?? 'default'}</div> : null,
}));
jest.mock('@/components/modals/NutritionGoalsModal', () => ({ NutritionGoalsModal: () => null }));
jest.mock('@/components/modals/PastWorkoutDetailModal', () => ({
  __esModule: true,
  default: () => null,
}));
jest.mock('@/components/modals/PastWorkoutsHistoryModal', () => ({
  __esModule: true,
  default: ({ visible }: { visible: boolean }) =>
    visible ? <div data-testid="workout-history-modal" /> : null,
}));
jest.mock('@/components/nutrition/AddFoodSheetModals', () => ({
  AddFoodSheetModals: () => null,
}));

jest.mock('@/hooks/useAddFoodSheet', () => ({
  useAddFoodSheet: () => ({
    rows: {},
    withReturn: (fn: unknown) => fn,
    returnToSheet: jest.fn(),
    stayClosed: jest.fn(),
    openFavoriteMeal: jest.fn(),
  }),
}));

jest.mock('@/hooks/useEmpiricalTDEE', () => ({
  useEmpiricalTDEE: () => ({ tdee: null, planDefaults: {} }),
}));
jest.mock('@/hooks/useConfettiTrigger', () => ({
  useConfettiTrigger: () => ({ triggerConfetti: jest.fn(), showConfetti: false }),
}));
jest.mock('@/hooks/useLocalToday', () => ({
  useLocalToday: () => new Date(2026, 5, 10).getTime(),
}));
jest.mock('@/hooks/useDailyNutritionSummary', () => ({
  useDailyNutritionSummary: jest.fn(() => ({
    nutritionGoal: null,
    calories: { consumed: 0, goal: 0 },
    refresh: jest.fn(async () => undefined),
  })),
}));
jest.mock('@/hooks/useNutritionLogs', () => ({
  useNutritionLogs: jest.fn(() => ({
    recentNutritionLogs: [],
    isLoading: false,
    refresh: jest.fn(async () => undefined),
  })),
}));
jest.mock('@/hooks/useWorkoutHistory', () => ({
  useWorkoutHistory: jest.fn(() => ({ workouts: [], isLoading: false })),
}));
jest.mock('@/services/dailyStepsRefresh', () => ({
  refreshDailyStepsIfStale: jest.fn(async () => undefined),
}));
jest.mock('@/utils/entryOnboardingRedirect', () => ({
  runEntryOnboardingRedirect: jest.fn(async () => false),
}));
jest.mock('@/utils/inBackground', () => ({ inBackground: jest.fn() }));

describe('Home lock gating and camera deep links', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockLockedScopes = new Set();
    mockLockPending = false;
    mockHeatmapSettings = { homeHeatmaps: 'both', homeHeatmapLayout: 'stacked' };
    mockUrlListener = null;
    mockAppStateListener = null;
    delete global.__PENDING_WIDGET_ACTION;
    mockUnlock.mockResolvedValue(false);
  });

  it('excludes locked heatmap sources and hides HomeHeatmaps when all configured sources are locked', () => {
    mockLockedScopes = new Set(['nutrition']);
    const { queryByTestId, rerender } = render(<HomeHeatmaps today={new Date(2026, 5, 10)} />);

    expect(queryByTestId('heatmap-home.heatmaps.workouts.title')).not.toBeNull();
    expect(queryByTestId('heatmap-home.heatmaps.nutrition.title')).toBeNull();

    mockLockedScopes = new Set(['workout', 'nutrition']);
    rerender(<HomeHeatmaps today={new Date(2026, 5, 10)} />);

    expect(queryByTestId('heatmap-home.heatmaps.workouts.title')).toBeNull();
    expect(queryByTestId('heatmap-home.heatmaps.nutrition.title')).toBeNull();
  });

  it('gates home action camera and workout/nutrition modals behind unlock', async () => {
    mockLockedScopes = new Set(['nutrition', 'workout']);
    const { result } = renderHook(() => useHomeShell());

    act(() => {
      result.current.bodyProps.homeActionHandlers.scan_barcode();
      result.current.bodyProps.homeActionHandlers.track_food();
      result.current.bodyProps.homeActionHandlers.log_cardio();
      result.current.bodyProps.onOpenWorkoutHistory();
    });

    await act(async () => {
      await Promise.resolve();
    });

    expect(mockUnlock).toHaveBeenCalledTimes(4);
    expect(mockOpenCamera).not.toHaveBeenCalled();
    expect(result.current.modals.isAddFoodVisible).toBe(false);
    expect(result.current.modals.isLogCardioVisible).toBe(false);
    expect(result.current.modals.isWorkoutHistoryVisible).toBe(false);
  });

  it('hides open HomeModals immediately when their area becomes locked', () => {
    const { result, rerender: rerenderHook } = renderHook(() => useHomeShell());

    act(() => {
      result.current.modals.open.addFood();
      result.current.modals.open.workoutHistory();
    });
    expect(result.current.modals.isAddFoodVisible).toBe(true);
    expect(result.current.modals.isWorkoutHistoryVisible).toBe(true);

    const view = render(<HomeModals controller={result.current.modals} />);
    expect(view.queryByTestId('add-food-modal')).not.toBeNull();
    expect(view.queryByTestId('workout-history-modal')).not.toBeNull();

    mockLockedScopes = new Set(['nutrition']);
    rerenderHook();
    view.rerender(<HomeModals controller={result.current.modals} />);

    expect(view.queryByTestId('add-food-modal')).toBeNull();
    expect(view.queryByTestId('workout-history-modal')).not.toBeNull();
  });

  it('opens My Meals from the Home add-food sheet on its selected meal, and resets direct Home entry', () => {
    const { result } = renderHook(() => useHomeShell());
    act(() => result.current.modals.open.addFood());
    const view = render(<HomeModals controller={result.current.modals} />);
    fireEvent.click(view.getByRole('button', { name: 'My meals' }));
    view.rerender(<HomeModals controller={result.current.modals} />);
    expect(view.queryByTestId('add-food-modal')).toBeNull();
    expect(view.getByTestId('my-meals-modal').textContent).toBe('lunch');
    act(() => result.current.modals.closeMyMeals());
    act(() => result.current.modals.open.myMeals());
    view.rerender(<HomeModals controller={result.current.modals} />);
    expect(view.getByTestId('my-meals-modal').textContent).toBe('default');
  });

  it('opens camera once on warm-start open-camera even when both Linking and AppState fire', () => {
    const { result } = renderHook(() => useHomeShell());
    expect(result.current).toBeDefined();
    expect(ExpoLinking.addEventListener).toHaveBeenCalled();
    expect(AppState.addEventListener).toHaveBeenCalled();

    // Case 1: redirectSystemPath set __PENDING_WIDGET_ACTION, Linking fires first, then AppState active
    global.__PENDING_WIDGET_ACTION = 'open-camera';
    act(() => {
      mockUrlListener?.({ url: 'com.werules.logger://?action=open-camera' });
      mockAppStateListener?.('active');
    });
    expect(mockOpenCamera).toHaveBeenCalledTimes(1);
    expect(mockOpenCamera).toHaveBeenCalledWith({ showBarcodeTextSearch: true });

    mockOpenCamera.mockClear();

    // Case 2: redirectSystemPath set __PENDING_WIDGET_ACTION, AppState active fires first, then Linking
    global.__PENDING_WIDGET_ACTION = 'open-camera';
    act(() => {
      mockAppStateListener?.('active');
      mockUrlListener?.({ url: 'com.werules.logger://?action=open-camera' });
    });
    expect(mockOpenCamera).toHaveBeenCalledTimes(1);
  });

  it('gates warm-start open-camera behind nutrition unlock once lock settings finish loading', async () => {
    mockLockPending = true;
    global.__PENDING_WIDGET_ACTION = 'open-camera';

    const { rerender } = renderHook(() => useHomeShell());
    expect(mockOpenCamera).not.toHaveBeenCalled();
    expect(mockUnlock).not.toHaveBeenCalled();

    // Lock settings resolve with nutrition locked; user cancels unlock -> camera must stay closed.
    mockLockPending = false;
    mockLockedScopes = new Set(['nutrition']);
    rerender();

    await act(async () => {
      await Promise.resolve();
    });

    expect(mockUnlock).toHaveBeenCalledTimes(1);
    expect(mockOpenCamera).not.toHaveBeenCalled();
  });
});
