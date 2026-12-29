import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { readFileSync } from 'fs';
import { join } from 'path';
import type { ReactNode } from 'react';

import { WorkoutSummaryCelebration } from '@/components/WorkoutSummaryCelebration';
import { WorkoutSummaryStatsCard } from '@/components/cards/WorkoutSummaryStatsCard';
import { WorkoutSummaryProgression } from '@/components/workout/WorkoutSummaryProgression';
import { type PersonalRecord, WorkoutAnalytics } from '@/database/services/WorkoutAnalytics';
import { WorkoutProgressionService } from '@/database/services/WorkoutProgressionService';
import { WorkoutService } from '@/database/services/WorkoutService';
import { useTheme } from '@/hooks/useTheme';
import { THEMES } from '@/theme';

jest.mock('@/lang/lang', () => ({
  __esModule: true,
  LANGUAGE_MULTIPLIERS: {},
  default: { t: (key: string) => key, language: 'en-US', resolvedLanguage: 'en-US' },
}));
jest.mock('@/hooks/useTheme', () => ({ useTheme: jest.fn() }));
jest.mock('platework/src/hooks/useDisplayFont', () => ({ useDisplayFont: () => ({}) }));
jest.mock('@/hooks/useEnergyUnit', () => ({
  useEnergyUnit: () => ({
    formatEnergy: (kcal: number) => String(Math.round(kcal)),
    unitLabel: 'kcal',
  }),
}));
jest.mock('@/hooks/useFormatAppNumber', () => ({
  useFormatAppNumber: () => ({
    locale: 'en-US',
    formatInteger: (value: number) => String(value),
    formatDecimal: (value: number) => String(value),
  }),
}));
jest.mock('@/hooks/useAppSafeAreaInsets', () => ({
  useAppSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('@/components/LoggyPose', () => ({
  LoggyPose: () => null,
  useLoggyVisible: () => false,
}));
jest.mock('@/components/workoutSummaryPose', () => ({
  SUMMARY_POSE_HEIGHT: 120,
  summaryPoseFor: () => 'celebrate',
}));
jest.mock('@/components/WorkoutSummaryHeader', () => ({
  WorkoutSummaryHeader: () => null,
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
    t: (key: string, options?: { first?: string; second?: string }) =>
      key === 'common.joinDot' ? `${options?.first} · ${options?.second}` : key,
  }),
}));

jest.mock('@/database/services/WorkoutAnalytics', () => ({
  WorkoutAnalytics: { detectPersonalRecords: jest.fn() },
}));
jest.mock('@/database/services/WorkoutProgressionService', () => ({
  WorkoutProgressionService: { projectTemplate: jest.fn() },
}));
jest.mock('@/database/services/WorkoutService', () => ({
  WorkoutService: { getWorkoutWithDetails: jest.fn() },
}));
jest.mock('@/hooks/useExerciseUserSettings', () => ({
  useExerciseUserSettings: () => ({ unitsFor: () => 'kg' }),
}));
jest.mock('@/components/modals/PastWorkoutDetailModal', () => ({
  __esModule: true,
  default: () => null,
}));
jest.mock('@/components/workout/WorkoutRecommendationList', () => ({
  WorkoutRecommendationList: () => null,
}));

const mockedTheme = jest.mocked(useTheme);
const depth = THEMES['kinetic-depth'];
const retro = THEMES['kinetic-retro'];

const statsProps = {
  totalTime: '47 min',
  volume: '5,240',
  volumeUnit: 'kg',
  personalRecords: 2,
  caloriesBurned: 312,
};

describe('WorkoutSummaryStatsCard (flat theme)', () => {
  beforeEach(() => {
    mockedTheme.mockReturnValue(depth);
  });

  it('shows the total time, volume with its unit, calories and records', () => {
    render(<WorkoutSummaryStatsCard {...statsProps} />);

    expect(screen.getByText('47')).toBeTruthy();
    expect(screen.getByText('5,240')).toBeTruthy();
    expect(screen.getByText('kg')).toBeTruthy();
    expect(screen.getByText('312')).toBeTruthy();
    expect(screen.getByText('kcal')).toBeTruthy();
    expect(screen.getByText('workoutSummary.personalRecords')).toBeTruthy();
    expect(screen.getByText('2')).toBeTruthy();
  });

  it('hides the records cell when there are no personal records', () => {
    render(<WorkoutSummaryStatsCard {...statsProps} personalRecords={0} />);

    expect(screen.queryByText('workoutSummary.personalRecords')).toBeNull();
    expect(screen.getByText('312')).toBeTruthy();
  });

  it('hides the calories cell when calories are missing', () => {
    render(<WorkoutSummaryStatsCard {...statsProps} caloriesBurned={undefined} />);

    expect(screen.queryByText('kcal')).toBeNull();
    expect(screen.queryByText('312')).toBeNull();
    expect(screen.getByText('5,240')).toBeTruthy();
  });
});

describe('WorkoutSummaryStatsCard (retro theme)', () => {
  beforeEach(() => {
    mockedTheme.mockReturnValue(retro);
  });

  it('renders the plated summary with time, volume, energy and records', () => {
    render(<WorkoutSummaryStatsCard {...statsProps} />);

    expect(screen.getByText('47')).toBeTruthy();
    expect(screen.getByText('5,240')).toBeTruthy();
    expect(screen.getByText('kg')).toBeTruthy();
    expect(screen.getByText('312')).toBeTruthy();
    expect(screen.getByText('2')).toBeTruthy();
  });

  it('omits the records tile when there are no personal records', () => {
    render(<WorkoutSummaryStatsCard {...statsProps} personalRecords={0} />);

    expect(screen.queryByText('2')).toBeNull();
    expect(screen.getByText('5,240')).toBeTruthy();
  });

  it('omits the energy tile when calories are missing', () => {
    render(<WorkoutSummaryStatsCard {...statsProps} caloriesBurned={undefined} />);

    expect(screen.queryByText('312')).toBeNull();
    expect(screen.queryByText('kcal')).toBeNull();
  });
});

describe('WorkoutSummaryCelebration', () => {
  const baseProps = {
    onGoHome: jest.fn(),
    totalTime: '47 min',
    volume: '5,240',
    volumeUnit: 'kg',
    personalRecords: 0,
  };

  beforeEach(() => {
    mockedTheme.mockReturnValue(depth);
  });

  it('shows no AI feedback button without onGetFeedback', () => {
    render(<WorkoutSummaryCelebration {...baseProps} />);

    expect(screen.queryByText('workoutSummary.getFeedback')).toBeNull();
  });

  it('shows the AI feedback button when onGetFeedback is supplied', () => {
    const onGetFeedback = jest.fn();
    render(<WorkoutSummaryCelebration {...baseProps} onGetFeedback={onGetFeedback} />);

    fireEvent.click(screen.getByText('workoutSummary.getFeedback'));
    expect(onGetFeedback).toHaveBeenCalledTimes(1);
  });

  it('shows the goal card with its translated title and progress keys', () => {
    render(
      <WorkoutSummaryCelebration
        {...baseProps}
        goalProgress={[{ exerciseName: 'Squat', current: 100, target: 120, unit: 'kg' }]}
      />
    );

    expect(screen.getByText('workoutSummary.goalTitle')).toBeTruthy();
    expect(screen.getByText('workoutSummary.goalProgress')).toBeTruthy();
    expect(screen.getByText('100 / 120 kg')).toBeTruthy();
  });

  it('shows the congratulations key instead of the percentage at full progress', () => {
    render(
      <WorkoutSummaryCelebration
        {...baseProps}
        goalProgress={[{ exerciseName: 'Squat', current: 120, target: 120, unit: 'kg' }]}
      />
    );

    expect(screen.getByText('exerciseGoals.card.congratulations')).toBeTruthy();
    expect(screen.queryByText('workoutSummary.goalProgress')).toBeNull();
  });
});

describe('WorkoutSummaryProgression personal records', () => {
  const record = (type: PersonalRecord['type'], weight: number, reps: number): PersonalRecord => ({
    exerciseId: 'bench',
    exerciseName: 'Bench Press',
    type,
    previousBest: { weight: 0, reps: 0, volume: 0, date: 0 },
    newRecord: { weight, reps, volume: weight * reps },
  });

  beforeEach(() => {
    mockedTheme.mockReturnValue(depth);
    jest.mocked(WorkoutService.getWorkoutWithDetails).mockResolvedValue({
      workoutLog: { templateId: null },
    } as unknown as Awaited<ReturnType<typeof WorkoutService.getWorkoutWithDetails>>);
    jest.mocked(WorkoutProgressionService.projectTemplate).mockResolvedValue([]);
  });

  it('makes one card per exercise listing both record types', async () => {
    jest
      .mocked(WorkoutAnalytics.detectPersonalRecords)
      .mockResolvedValue([record('weight', 80, 5), record('volume', 80, 5)]);

    render(<WorkoutSummaryProgression logId="log-1" />);

    await waitFor(() => expect(screen.getByText('Bench Press')).toBeTruthy());
    expect(screen.getAllByText('Bench Press')).toHaveLength(1);
    expect(
      screen.getByText('weeklyReview.prTypes.weight · weeklyReview.prTypes.volume')
    ).toBeTruthy();
    expect(screen.getByText('workoutSummary.personalRecords')).toBeTruthy();
  });
});

describe('WorkoutSummaryScreen wiring', () => {
  it('passes the AI feedback handler only when AI is configured', () => {
    const source = readFileSync(
      join(__dirname, '..', '..', 'app', 'app', 'workout', 'workout-summary.tsx'),
      'utf8'
    );

    expect(source).toContain('onGetFeedback={isAiConfigured ? handleGetFeedback : undefined}');
  });
});
