/**
 * @jest-environment jsdom
 */
import { act, render, screen } from '@testing-library/react';
import React from 'react';

import ProfileScreen from '@/app/app/(tabs)/profile';
import ProgressScreen from '@/app/app/(tabs)/progress';
import { useAppLock } from '@/context/AppLockContext';
import { useMenstrualCycle } from '@/hooks/useMenstrualCycle';
import { useProgressData } from '@/hooks/useProgressData';
import { useUser } from '@/hooks/useUser';
import { useUserMetrics } from '@/hooks/useUserMetrics';
import { useWeightPrediction } from '@/hooks/useWeightPrediction';

const mockRouterNavigate = jest.fn();
const mockDeactivateTracking = jest.fn();
const mockResumeTracking = jest.fn();
const mockEditFitnessModalPropsSpy = jest.fn();
const mockPersonalInfoSaveRef: { fn?: (data: any) => Promise<void> } = {};

jest.mock('expo-router', () => ({
  useIsFocused: () => true,
  useRouter: () => ({ navigate: mockRouterNavigate }),
}));
jest.mock('@/lang/lang', () => ({
  __esModule: true,
  DEFAULT_LANG: 'en-US',
  default: { language: 'en-US' },
}));
jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (k: string) => k, i18n: { language: 'en-US' } }),
}));
jest.mock('lucide-react-native', () => {
  const icon = (name: string) => () => <span data-icon={name} />;
  return new Proxy({ __esModule: true }, { get: (_, n) => icon(String(n)) });
});
jest.mock('@/hooks/useTheme', () => ({
  useTheme: () => require('@/theme').THEMES['kinetic-depth'],
}));
jest.mock('platework/src/hooks/useDisplayFont', () => ({ useDisplayFont: () => ({}) }));
jest.mock('@/hooks/useWeightOutlook', () => ({
  useWeightOutlook: () => ({ jump: null, forecast: null }),
}));
jest.mock('@/hooks/useDisplayName', () => ({ useDisplayName: (n?: string) => n || 'User' }));
jest.mock('@/hooks/useAppSafeAreaInsets', () => ({
  useAppSafeAreaInsets: () => ({ top: 0, bottom: 24, left: 0, right: 0 }),
}));
jest.mock('@/hooks/useFormatAppNumber', () => ({
  useFormatAppNumber: () => ({
    formatDecimal: (v: number) => String(v),
    formatInteger: (v: number) => String(v),
    formatRoundedDecimal: (v: number) => String(v),
  }),
}));
jest.mock('@/hooks/useSettings', () => ({
  useSettings: () => ({
    units: 'metric',
    weightUnit: 'kg',
    heightUnit: 'cm',
    chartTooltipPosition: 'top',
    showWeightPrediction: true,
    showDietBalance: true,
    showTrainingBalance: true,
    trackingFocus: 'both',
  }),
}));
jest.mock('@/hooks/useSyncTracking', () => ({
  useSyncTracking: () => ({ isSyncing: false, syncNow: jest.fn(), syncInBackground: jest.fn() }),
}));
jest.mock('@/hooks/useMuscleLoad', () => ({
  useMuscleLoad: () => ({ load: new Map(), sets: [], isLoading: false }),
}));
jest.mock('@/hooks/useSupporter', () => ({ useSupporterRecord: () => null }));
jest.mock('@/hooks/useNeedsSetup', () => ({
  useNeedsSetup: () => ({ needsSetup: false, finishSetup: jest.fn() }),
}));
jest.mock('@/context/AppLockContext', () => ({
  useAppLock: jest.fn(() => ({ isLocked: () => false })),
}));
jest.mock('@/context/ChartTooltipContext', () => ({
  ChartTooltipProvider: ({ children }: any) => <>{children}</>,
  useChartTooltip: () => ({ dismissAll: jest.fn() }),
}));
jest.mock('@/hooks/useProgressData', () => ({
  useProgressData: jest.fn(),
}));
jest.mock('@/hooks/useUser', () => ({ useUser: jest.fn() }));
jest.mock('@/hooks/useUserMetrics', () => ({ useUserMetrics: jest.fn() }));
jest.mock('@/hooks/useWeightPrediction', () => ({ useWeightPrediction: jest.fn() }));
jest.mock('@/hooks/useMenstrualCycle', () => ({ useMenstrualCycle: jest.fn() }));
jest.mock('@/database/services/UserService', () => ({
  UserService: { updateUserProfile: jest.fn().mockResolvedValue(undefined) },
}));
jest.mock('@/utils/fitnessProfilePersistence', () => ({
  persistFitnessDetails: jest.fn().mockResolvedValue(undefined),
}));
jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));
jest.mock('@/utils/inBackground', () => ({ inBackground: jest.fn() }));
jest.mock('@/utils/progressEmptyPeriod', () => ({ emptyProgressSections: () => [] }));
jest.mock('platework/src/theme/skin', () => ({
  ...jest.requireActual('platework/src/theme/skin'),
  listCardTone: () => 'neutral',
}));

jest.mock('@/components/ScreenLayout', () => ({
  ScreenLayout: ({ children }: any) => <div>{children}</div>,
}));
jest.mock('@/components/theme/ScreenHeader', () => ({
  ScreenHeader: ({ title }: any) => <div>{title}</div>,
}));
jest.mock('platework/src/components/HeaderMenuButton', () => ({ HeaderMenuButton: () => null }));
jest.mock('platework/src/components/IconButton', () => ({ IconButton: () => null }));
jest.mock('platework/src/components/AnimatedContent', () => ({
  AnimatedContent: ({ children }: any) => <div>{children}</div>,
}));
jest.mock('platework/src/components/SkeletonLoader', () => ({ SkeletonLoader: () => null }));
jest.mock('platework/src/components/ProgressIndicator', () => ({ ProgressIndicator: () => null }));
jest.mock('platework/src/components/ListGroup', () => ({
  ListGroup: ({ children }: any) => <div>{children}</div>,
}));
jest.mock('@/components/ManagementItem', () => ({ ManagementItem: () => null }));
jest.mock('@/components/ShowMoreButton', () => ({
  __esModule: true,
  default: ({ label, onPress }: any) => <button onClick={onPress}>{label}</button>,
}));
jest.mock('@/components/BottomPopUpMenu', () => ({ BottomPopUpMenu: () => null }));
jest.mock('@/components/modals/DataSettingsModal', () => ({ DataSettingsModal: () => null }));
jest.mock('@/components/lock/AreaLockGate', () => ({
  AreaLockGate: ({ children }: any) => <div>{children}</div>,
}));
jest.mock('@/components/progress/ProgressDateFilter', () => ({ ProgressDateFilter: () => null }));
jest.mock('@/components/progress/ProgressEmptyPeriodNotice', () => ({
  ProgressEmptyPeriodNotice: () => null,
}));
jest.mock('@/components/progress/ProgressInsightsSection', () => ({
  ProgressInsightsSection: () => null,
}));
jest.mock('@/components/coach/PeriodReviewButton', () => ({ PeriodReviewButton: () => null }));
jest.mock('@/components/cards/CaloriesBurnedCard', () => ({
  CaloriesBurnedCard: () => <div data-testid="calories-burned-card" />,
}));
jest.mock('@/components/progress/BodyMetricsCharts', () => ({
  BodyMetricsCharts: () => <div data-testid="body-metrics-charts" />,
}));
jest.mock('@/components/progress/NutritionCharts', () => ({
  NutritionCharts: () => <div data-testid="nutrition-charts" />,
}));
jest.mock('@/components/progress/DietBalanceCard', () => ({
  DietBalanceCard: () => <div data-testid="diet-balance-card" />,
}));
jest.mock('@/components/progress/TrainingBalanceCard', () => ({
  TrainingBalanceCard: () => <div data-testid="training-balance-card" />,
}));
jest.mock('@/components/progress/WorkoutCharts', () => ({
  WorkoutCharts: () => <div data-testid="workout-charts" />,
}));
jest.mock('@/components/progress/MuscleLoadCard', () => ({
  MuscleLoadCard: () => <div data-testid="muscle-load-card" />,
}));
jest.mock('@/components/progress/WeeklyMuscleSetsCard', () => ({
  WeeklyMuscleSetsCard: () => <div data-testid="weekly-muscle-sets-card" />,
}));
jest.mock('@/components/progress/StrengthLevelsCard', () => ({
  StrengthLevelsCard: () => <div data-testid="strength-levels-card" />,
}));
jest.mock('@/components/progress/VolumeCaloriesChart', () => ({
  VolumeCaloriesChart: () => <div data-testid="volume-calories-chart" />,
}));
jest.mock('@/components/progress/BodyCompProteinChart', () => ({
  BodyCompProteinChart: () => <div data-testid="body-comp-protein-chart" />,
}));
jest.mock('@/components/progress/MenstrualPerformanceChart', () => ({
  MenstrualPerformanceChart: () => <div data-testid="menstrual-chart" />,
}));
jest.mock('@/components/progress/RecoveryTrainingChart', () => ({
  RecoveryTrainingChart: () => <div data-testid="recovery-training-chart" />,
}));
jest.mock('@/components/progress/MacroMuscleChart', () => ({
  MacroMuscleChart: () => <div data-testid="macro-muscle-chart" />,
}));
jest.mock('@/components/progress/MoodHistoryChart', () => ({
  MoodHistoryChart: () => <div data-testid="mood-history-chart" />,
}));
jest.mock('@/components/progress/MoodCaloriesChart', () => ({
  MoodCaloriesChart: () => <div data-testid="mood-calories-chart" />,
}));
jest.mock('@/components/progress/MoodVolumeChart', () => ({
  MoodVolumeChart: () => <div data-testid="mood-volume-chart" />,
}));
jest.mock('@/components/progress/MoodMacrosChart', () => ({
  MoodMacrosChart: () => <div data-testid="mood-macros-chart" />,
}));
jest.mock('@/components/progress/AdherenceHistoryChart', () => ({
  AdherenceHistoryChart: () => null,
}));
jest.mock('@/components/progress/ProgressChartSection', () => ({
  ProgressChartSection: ({ children }: any) => <div>{children}</div>,
}));
jest.mock('@/components/charts/LineChart', () => ({ LineChart: () => null }));

jest.mock('platework/src/components/GenericCard', () => ({
  GenericCard: ({ children }: any) => <div>{children}</div>,
}));
jest.mock('platework/src/components/StatCard', () => ({
  StatCard: ({ title, action }: any) => (
    <div data-testid={`stat-${title}`}>
      {action ? <button onClick={action.onPress}>{action.label}</button> : null}
    </div>
  ),
}));
jest.mock('platework/src/skin/Sticker', () => ({ Sticker: () => null }));
jest.mock('@/components/profile/FinishSetupCard', () => ({ FinishSetupCard: () => null }));
jest.mock('@/components/profile/ProfileIdentityHeader', () => ({
  ProfileIdentityHeader: () => null,
}));
jest.mock('@/components/profile/RestGameHighscoreCard', () => ({
  RestGameHighscoreCard: () => null,
}));
jest.mock('@/components/modals/BodyMetricsHistoryModal', () => ({
  __esModule: true,
  default: () => <div data-testid="body-metrics-history-modal" />,
}));
jest.mock('@/components/modals/AddUserMetricEntryModal', () => ({
  __esModule: true,
  default: () => <div data-testid="add-metric-modal" />,
}));
jest.mock('@/components/modals/EditFitnessDetailsModal', () => ({
  EditFitnessDetailsModal: (props: any) => {
    mockEditFitnessModalPropsSpy(props);
    return null;
  },
}));
jest.mock('@/components/modals/EditPersonalInfoModal', () => ({
  EditPersonalInfoModal: ({ onSave }: any) => {
    mockPersonalInfoSaveRef.fn = onSave;
    return null;
  },
}));

const sampleProgressData = {
  weightHistory: [],
  weightTrendHistory: [],
  fatHistory: [],
  ffmiHistory: [],
  nutritionHistory: [],
  workoutVolumeHistory: [],
  muscleGroupSets: [],
  measurementsHistory: {},
  insights: null,
  correlationHistory: [{ date: 1 }],
  bodyCompProteinHistory: [{ date: 1 }],
  cycleBandHistory: [{ date: 1 }],
  recoveryTrainingHistory: [{ date: 1 }],
  macroMuscleHistory: [{ date: 1 }],
  moodHistory: [{ date: 1 }],
  moodCaloriesHistory: [{ date: 1 }],
  moodVolumeHistory: [{ date: 1 }],
  moodMacrosHistory: [{ date: 1 }],
  waterIntakeHistory: [],
  supplementIntakeSeries: [],
};

describe('ProgressScreen and ProfileScreen bug fixes', () => {
  const originalRic = globalThis.requestIdleCallback;
  const originalCic = globalThis.cancelIdleCallback;

  beforeEach(() => {
    jest.useFakeTimers();
    jest.clearAllMocks();
    delete (globalThis as any).requestIdleCallback;
    delete (globalThis as any).cancelIdleCallback;
    jest.mocked(useAppLock).mockReturnValue({ isLocked: () => false } as never);
    jest.mocked(useProgressData).mockReturnValue({
      data: sampleProgressData,
      allAggregationData: {
        daily: sampleProgressData,
        weekly: sampleProgressData,
        monthly: sampleProgressData,
      },
      isLoading: false,
      preset: '30D',
      changePreset: jest.fn(),
      appliedCustomRange: null,
      applyCustomRange: jest.fn(),
      range: { start: new Date(2026, 11, 1).getTime(), end: new Date(2026, 11, 26).getTime() },
      useWeeklyAverages: false,
      setUseWeeklyAverages: jest.fn(),
      refresh: jest.fn(),
      hasAnyAggregationData: (fn: (d: any) => any[]) => (fn(sampleProgressData) ?? []).length > 0,
    } as never);
  });

  afterEach(() => {
    jest.useRealTimers();
    if (originalRic) {
      globalThis.requestIdleCallback = originalRic;
    }
    if (originalCic) {
      globalThis.cancelIdleCallback = originalCic;
    }
  });

  it('does not double bottom safe-area inset inside the progress ScrollView', () => {
    const { container } = render(<ProgressScreen />);
    const padded = Array.from(container.querySelectorAll('div')).find(
      (node) => node.style.paddingBottom === '32px'
    );

    expect(padded).toBeTruthy();
    expect(
      Array.from(container.querySelectorAll('div')).some(
        (node) => node.style.paddingBottom === '56px'
      )
    ).toBe(false);
  });

  it('advances chartPhase in ProgressScreen without requestIdleCallback even when mounting with isLoading=false', () => {
    render(<ProgressScreen />);

    act(() => {
      jest.advanceTimersByTime(10);
    });
    expect(screen.getByTestId('nutrition-charts')).toBeTruthy();
    expect(screen.getByTestId('workout-charts')).toBeTruthy();
    expect(screen.getByTestId('training-balance-card')).toBeTruthy();

    act(() => {
      jest.advanceTimersByTime(500);
    });
    expect(screen.getByTestId('volume-calories-chart')).toBeTruthy();
    expect(screen.getByTestId('mood-history-chart')).toBeTruthy();
  });

  it('hides nutrition, workout, and combined sub-charts in ProgressScreen when locked', () => {
    jest.mocked(useAppLock).mockReturnValue({
      isLocked: (area: string) => area === 'nutrition' || area === 'workout',
    } as never);

    render(<ProgressScreen />);
    act(() => {
      jest.advanceTimersByTime(600);
    });

    expect(screen.getByTestId('body-metrics-charts')).toBeTruthy();
    expect(screen.getByTestId('mood-history-chart')).toBeTruthy();

    expect(screen.queryByTestId('nutrition-charts')).toBeNull();
    expect(screen.queryByTestId('workout-charts')).toBeNull();
    expect(screen.queryByTestId('training-balance-card')).toBeNull();
    expect(screen.queryByTestId('muscle-load-card')).toBeNull();
    expect(screen.queryByTestId('weekly-muscle-sets-card')).toBeNull();
    expect(screen.queryByTestId('volume-calories-chart')).toBeNull();
    expect(screen.queryByTestId('body-comp-protein-chart')).toBeNull();
    expect(screen.queryByTestId('recovery-training-chart')).toBeNull();
    expect(screen.queryByTestId('macro-muscle-chart')).toBeNull();
    expect(screen.queryByTestId('mood-calories-chart')).toBeNull();
    expect(screen.queryByTestId('mood-volume-chart')).toBeNull();
    expect(screen.queryByTestId('mood-macros-chart')).toBeNull();
  });

  it('preserves dbUser fields in EditFitnessDetailsModal when metrics is null, and enforces progress/cycle locks on ProfileScreen', async () => {
    const dbUser = {
      fullName: 'Ada',
      email: 'ada@example.com',
      dateOfBirth: new Date(1995, 4, 10).getTime(),
      gender: 'female',
      handedness: 'right',
      avatarIcon: 'person',
      avatarColor: 'emerald',
      weightGoal: 'lose',
      fitnessGoal: 'strength',
      activityLevel: 4,
      liftingExperience: 'advanced',
      getAge: () => 30,
    };
    jest.mocked(useUser).mockReturnValue({ user: dbUser, isLoading: false } as never);
    jest.mocked(useUserMetrics).mockReturnValue({ metrics: null, isLoading: false } as never);
    jest.mocked(useWeightPrediction).mockReturnValue({
      shouldShow: true,
      predictedWeightKg: 62,
    } as never);
    jest.mocked(useMenstrualCycle).mockReturnValue({
      isActive: true,
      pausedCycle: null,
      deactivateTracking: mockDeactivateTracking,
      resumeTracking: mockResumeTracking,
    } as never);

    const { rerender } = render(<ProfileScreen />);

    const lastModalProps = mockEditFitnessModalPropsSpy.mock.calls.at(-1)?.[0];
    expect(lastModalProps.initialData).toEqual(
      expect.objectContaining({
        dob: '1995-05-10',
        gender: 'female',
        weightGoal: 'lose',
        fitnessGoal: 'strength',
        activityLevel: 4,
        experience: 'advanced',
        weight: '',
        height: '',
      })
    );

    // Now lock progress and cycle while metrics exist
    jest.mocked(useUserMetrics).mockReturnValue({
      metrics: { weight: 65, height: 170, bodyFat: 20, bmi: 22.5 },
      isLoading: false,
    } as never);
    jest.mocked(useAppLock).mockReturnValue({
      isLocked: (area: string) => area === 'progress' || area === 'cycle',
    } as never);

    rerender(<ProfileScreen />);

    expect(screen.queryByTestId('stat-profile.stats.weight')).toBeNull();
    expect(screen.queryByTestId('stat-profile.stats.height')).toBeNull();
    expect(screen.queryByTestId('stat-profile.stats.bodyFat')).toBeNull();
    expect(screen.queryByTestId('stat-profile.stats.bmi')).toBeNull();
    expect(screen.queryByText('profile.history')).toBeNull();
    expect(screen.queryByText('profile.weightPrediction.title')).toBeNull();
    expect(screen.getByTestId('stat-profile.stats.age')).toBeTruthy();

    await act(async () => {
      await mockPersonalInfoSaveRef.fn?.({
        fullName: 'Ada',
        email: 'ada@example.com',
        dob: '',
        gender: 'female',
        handedness: 'right',
        trackCycle: false,
      });
    });
    expect(mockDeactivateTracking).not.toHaveBeenCalled();
    expect(mockResumeTracking).not.toHaveBeenCalled();
  });
});
