import { fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { Linking } from 'react-native';

import { StrengthLevelsCard } from '@/components/progress/StrengthLevelsCard';
import {
  OPENPOWERLIFTING_URL,
  StrengthHowItWorks,
  StrengthLevelSummary,
} from '@/components/strength/StrengthLevelSummary';
import { useAppLock } from '@/context/AppLockContext';
import type { ExerciseStrengthGrade } from '@/database/repositories/StrengthLevelRepository';
import { useStrengthLevels } from '@/hooks/useStrengthLevels';
import { useTheme } from '@/hooks/useTheme';
import { resolveTheme, THEMES, type Theme } from '@/theme';
import type { StrengthGrade } from '@/utils/strengthLevel';

jest.mock('@/lang/lang', () => ({
  __esModule: true,
  LANGUAGE_MULTIPLIERS: {},
  default: { t: (key: string) => key, language: 'en-US', resolvedLanguage: 'en-US' },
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
jest.mock('@/hooks/useExerciseUserSettings', () => ({
  useExerciseUserSettings: () => ({ unitsFor: () => 'metric' }),
}));
jest.mock('@/hooks/useFormatAppNumber', () => ({
  useFormatAppNumber: () => ({ formatDecimal: (value: number) => String(value) }),
}));
jest.mock('@/context/AppLockContext', () => ({
  useAppLock: jest.fn(),
}));
jest.mock('@/hooks/useStrengthLevels', () => ({
  useStrengthLevels: jest.fn(),
}));
jest.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, params?: Record<string, string>) => {
      if (key === 'strengthLevels.toReach' && params?.level) {
        return `${key}:${params.level}`;
      }
      if (key === 'strengthLevels.rangeLabel' && params?.lower && params?.upper) {
        return `${params.lower}-${params.upper}`;
      }
      return key;
    },
  }),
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

const mockedTheme = jest.mocked(useTheme);
const mockedAppLock = jest.mocked(useAppLock);
const mockedStrengthLevels = jest.mocked(useStrengthLevels);

const depth = THEMES['kinetic-depth'];
const retro = THEMES['kinetic-retro'];
const platedScope = resolveTheme('kinetic-scope', { isPlated: true });

const intermediateGrade: StrengthGrade = {
  level: 'intermediate',
  upperLevel: null,
  normalizedStrength: 1.35,
  nextLevel: 'advanced',
  nextLevelKg: 120,
};

const eliteGrade: StrengthGrade = {
  level: 'elite',
  upperLevel: null,
  normalizedStrength: 2.3,
  nextLevel: null,
  nextLevelKg: null,
};

const rangeGrade: StrengthGrade = {
  level: 'novice',
  upperLevel: 'intermediate',
  normalizedStrength: 1.0,
  nextLevel: null,
  nextLevelKg: null,
};

describe('StrengthLevelSummary', () => {
  it.each<[string, Theme, boolean]>([
    ['flat (kinetic-depth)', depth, false],
    ['plated (kinetic-retro)', retro, true],
    ['plated (kinetic-scope)', platedScope, true],
  ])(
    'renders exercise name, level label, estimated 1RM, and next target on %s',
    (_name, theme, expectPlated) => {
      mockedTheme.mockReturnValue(theme);
      render(
        <StrengthLevelSummary
          exerciseId="barbell-bench-press"
          exerciseName="Barbell Bench Press"
          grade={intermediateGrade}
          estimated1RmKg={95}
        />
      );

      expect(screen.getByText('Barbell Bench Press')).toBeTruthy();
      expect(screen.getByText('strengthLevels.levels.intermediate')).toBeTruthy();
      expect(screen.getByText(/^95( |$)/)).toBeTruthy();
      expect(screen.getByText('strengthLevels.estimated1rm')).toBeTruthy();
      expect(screen.getByText(/^120( |$)/)).toBeTruthy();
      expect(
        screen.getByText('strengthLevels.toReach:strengthLevels.levels.advanced')
      ).toBeTruthy();

      if (expectPlated) {
        expect(screen.getByTestId('stat-readout-current')).toBeTruthy();
        expect(screen.getByTestId('stat-readout-next')).toBeTruthy();
      } else {
        expect(screen.queryByTestId('stat-readout-current')).toBeNull();
        expect(screen.queryByTestId('stat-readout-next')).toBeNull();
      }
    }
  );

  it('works without exerciseName (as in ViewExerciseModal) on flat and plated themes', () => {
    mockedTheme.mockReturnValue(platedScope);
    const { rerender } = render(
      <StrengthLevelSummary
        exerciseId="barbell-squat"
        grade={intermediateGrade}
        estimated1RmKg={140}
      />
    );

    const platedHeading = screen.getByText('strengthLevels.levels.intermediate');
    expect(platedHeading).toBeTruthy();
    expect(platedHeading.getAttribute('style')).toContain('italic');
    expect(screen.getByText(/^140( |$)/)).toBeTruthy();

    mockedTheme.mockReturnValue(depth);
    rerender(
      <StrengthLevelSummary
        exerciseId="barbell-squat"
        grade={intermediateGrade}
        estimated1RmKg={140}
      />
    );

    const flatHeading = screen.getByText('strengthLevels.levels.intermediate');
    expect(flatHeading).toBeTruthy();
    expect(flatHeading.getAttribute('style') ?? '').not.toContain('italic');
  });

  it('omits next level readout for Elite', () => {
    mockedTheme.mockReturnValue(retro);
    render(
      <StrengthLevelSummary
        exerciseId="deadlift"
        exerciseName="Deadlift"
        grade={eliteGrade}
        estimated1RmKg={240}
      />
    );

    expect(screen.getAllByText('strengthLevels.levels.elite')).toHaveLength(2);
    expect(screen.getByTestId('stat-readout-current')).toBeTruthy();
    expect(screen.queryByTestId('stat-readout-next')).toBeNull();
    expect(screen.queryByText(/strengthLevels\.toReach/)).toBeNull();
  });

  it('renders range wording and otherNote when upperLevel is present', () => {
    mockedTheme.mockReturnValue(depth);
    render(
      <StrengthLevelSummary
        exerciseId="overhead-press"
        exerciseName="Overhead Press"
        grade={rangeGrade}
        estimated1RmKg={62.5}
      />
    );

    expect(
      screen.getByText('strengthLevels.levels.novice-strengthLevels.levels.intermediate')
    ).toBeTruthy();
    expect(screen.getByText('strengthLevels.otherNote')).toBeTruthy();
    expect(screen.queryByText(/strengthLevels\.toReach/)).toBeNull();
  });
});

describe('StrengthHowItWorks', () => {
  it('toggles expanded note and source link on press', () => {
    mockedTheme.mockReturnValue(platedScope);
    const openUrlSpy = jest.spyOn(Linking, 'openURL').mockResolvedValue(true);

    const { container } = render(<StrengthHowItWorks />);

    const toggle = screen.getByRole('button', { name: 'strengthLevels.howItWorks' });
    expect(container.querySelector('[data-icon="ChevronDown"]')).toBeTruthy();
    expect(container.querySelector('[data-icon="ChevronUp"]')).toBeNull();
    expect(screen.queryByText('strengthLevels.sourceNote')).toBeNull();
    expect(screen.queryByText('strengthLevels.sourceLink')).toBeNull();

    fireEvent.click(toggle);
    expect(container.querySelector('[data-icon="ChevronUp"]')).toBeTruthy();
    expect(container.querySelector('[data-icon="ChevronDown"]')).toBeNull();
    expect(screen.getByText('strengthLevels.sourceNote')).toBeTruthy();
    const sourceLink = screen.getByRole('button', { name: 'strengthLevels.sourceLink' });
    fireEvent.click(sourceLink);
    expect(openUrlSpy).toHaveBeenCalledWith(OPENPOWERLIFTING_URL);

    fireEvent.click(toggle);
    expect(container.querySelector('[data-icon="ChevronDown"]')).toBeTruthy();
    expect(screen.queryByText('strengthLevels.sourceNote')).toBeNull();

    openUrlSpy.mockRestore();
  });
});

describe('StrengthLevelsCard', () => {
  const grades = new Map<string, ExerciseStrengthGrade>([
    [
      'barbell-bench-press',
      {
        exerciseId: 'barbell-bench-press',
        exerciseName: 'Barbell Bench Press',
        estimated1RmKg: 95,
        grade: intermediateGrade,
      },
    ],
    [
      'deadlift',
      {
        exerciseId: 'deadlift',
        exerciseName: 'Deadlift',
        estimated1RmKg: 240,
        grade: eliteGrade,
      },
    ],
  ]);

  beforeEach(() => {
    mockedAppLock.mockReturnValue({ isLocked: () => false } as unknown as ReturnType<
      typeof useAppLock
    >);
    mockedStrengthLevels.mockReturnValue({
      grades,
      performedWithoutWeighIn: false,
    } as unknown as ReturnType<typeof useStrengthLevels>);
  });

  it('renders PlatedBandCard with plated readouts on plated themes and flat card on flat themes', () => {
    mockedTheme.mockReturnValue(platedScope);
    const { rerender } = render(<StrengthLevelsCard />);

    expect(screen.getByRole('heading', { name: 'strengthLevels.title' })).toBeTruthy();
    expect(screen.getByText('Deadlift')).toBeTruthy();
    expect(screen.getByText('Barbell Bench Press')).toBeTruthy();
    expect(screen.getAllByTestId('stat-readout-current')).toHaveLength(2);
    expect(screen.getAllByTestId('stat-readout-next')).toHaveLength(1);
    expect(screen.getByRole('button', { name: 'strengthLevels.howItWorks' })).toBeTruthy();

    mockedTheme.mockReturnValue(depth);
    rerender(<StrengthLevelsCard />);

    expect(screen.getByText('strengthLevels.title')).toBeTruthy();
    expect(screen.queryByRole('heading', { name: 'strengthLevels.title' })).toBeNull();
    expect(screen.queryByTestId('stat-readout-current')).toBeNull();
    expect(screen.getByText('Deadlift')).toBeTruthy();
    expect(screen.getByText('Barbell Bench Press')).toBeTruthy();
  });
});
