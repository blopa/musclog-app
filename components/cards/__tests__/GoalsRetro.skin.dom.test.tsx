import { render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';

import { CurrentExerciseGoalCard } from '@/components/cards/CurrentExerciseGoalCard';
import { CurrentGoalsCard } from '@/components/cards/CurrentGoalsCard';
import { GoalHistoryCard } from '@/components/cards/GoalHistoryCard';
import { EatingPhaseBadge } from '@/components/EatingPhaseBadge';
import type ExerciseGoal from '@/database/models/ExerciseGoal';
import { useExerciseGoalProgress } from '@/hooks/useExerciseGoalProgress';
import { useTheme } from '@/hooks/useTheme';
import { THEMES } from '@/theme';
import { MACRO_TONES } from '@/utils/skin';
import { SKIN_BOX_TONES } from '@/utils/skinBox';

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
jest.mock('@/hooks/useEnergyUnit', () => ({
  useEnergyUnit: () => ({ formatEnergy: String, unitLabel: 'kcal' }),
}));
jest.mock('@/hooks/useFormatAppNumber', () => ({
  useFormatAppNumber: () => ({
    locale: 'en-US',
    formatInteger: String,
    formatRoundedDecimal: (value: number, decimals = 1) =>
      Number(value.toFixed(decimals)).toString(),
  }),
}));
jest.mock('@/hooks/useSettings', () => ({
  useSettings: () => ({ units: 'metric' }),
}));
jest.mock('@/hooks/useExerciseGoalProgress', () => ({
  useExerciseGoalProgress: jest.fn(),
}));
jest.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, params?: Record<string, unknown>) => {
      if (key === 'common.joinBullet' && params) {
        return `${String(params.first)} • ${String(params.second)}`;
      }
      if (params && 'count' in params && 'target' in params) {
        return `${key}:${String(params.count)}/${String(params.target)}`;
      }
      return key;
    },
  }),
}));
jest.mock('@/components/BottomPopUpMenu', () => ({
  BottomPopUpMenu: () => null,
}));
jest.mock('@/components/modals/ConfirmationModal', () => ({
  ConfirmationModal: () => null,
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

const mockedTheme = jest.mocked(useTheme);
const mockedProgress = jest.mocked(useExerciseGoalProgress);

const depth = THEMES['kinetic-depth'];
const retro = THEMES['kinetic-retro'];

function cssColor(color: string): string {
  const probe = document.createElement('div');
  probe.style.color = color;
  return probe.style.color;
}

describe('EatingPhaseBadge skin', () => {
  it('keeps flat skin without plate padding or display font', () => {
    mockedTheme.mockReturnValue(depth);
    const { container } = render(<EatingPhaseBadge phase="cutting" />);
    const label = screen.getByText('eatingPhaseBadge.cutting');

    expect(label.style.fontStyle).not.toBe('italic');
    expect(container.querySelector('path')).toBeNull();
    expect(
      Array.from(container.querySelectorAll('div')).some(
        (node) => node.style.paddingRight !== '' && node.style.paddingRight !== undefined
      )
    ).toBe(false);
  });

  it.each([
    ['cutting', 'highlight'],
    ['maintenance', 'feature'],
    ['bulking', 'info'],
    ['lean-bulk', 'primary'],
  ] as const)('maps %s to retro tone %s with plate and display font', (phase, toneKey) => {
    mockedTheme.mockReturnValue(retro);
    const { container } = render(<EatingPhaseBadge phase={phase} />);
    const label = screen.getByText(`eatingPhaseBadge.${phase}`);
    const tone = retro.skin.tones![SKIN_BOX_TONES[toneKey]];

    expect(label.style.fontStyle).toBe('italic');
    expect(label.style.color).toBe(cssColor(tone.ink));
    expect(
      Array.from(container.querySelectorAll('div')).some(
        (node) => node.style.paddingRight === `${retro.skin.plateOffset.sm}px`
      )
    ).toBe(true);
  });
});

describe('CurrentGoalsCard skin', () => {
  const goal = {
    phase: 'cutting' as const,
    calories: 2100,
    protein: 180,
    carbs: 200,
    fat: 65,
    targetWeight: 75,
    bodyFat: 12.5,
    ffmi: 21.4,
    bmi: 23.2,
  };

  it('keeps flat skin without PlatedStatTile or retro plates', () => {
    mockedTheme.mockReturnValue(depth);
    const { container } = render(<CurrentGoalsCard goal={goal} />);

    expect(screen.getByText('currentGoalsCard.dailyTarget')).toBeTruthy();
    expect(screen.getByText('2100')).toBeTruthy();
    expect(screen.getByText(/currentGoalsCard\.protein/)).toBeTruthy();
    expect(container.querySelector('path')).toBeNull();
    expect(
      Array.from(container.querySelectorAll('div')).some(
        (node) => node.style.paddingRight === `${retro.skin.plateOffset.sm}px`
      )
    ).toBe(false);
  });

  it('renders inset macro readouts and preserves the retro info icons and display font', () => {
    mockedTheme.mockReturnValue(retro);
    const { container } = render(<CurrentGoalsCard goal={goal} />);
    const tones = retro.skin.tones!;

    const proteinLabel = screen.getByText(/currentGoalsCard\.protein/);
    const carbsLabel = screen.getByText(/currentGoalsCard\.carbs/);
    const fatsLabel = screen.getByText(/currentGoalsCard\.fats/);
    for (const [label, macro] of [
      [proteinLabel, 'protein'],
      [carbsLabel, 'carbs'],
      [fatsLabel, 'fat'],
    ] as const) {
      expect(label.style.color).toBe(cssColor(retro.colors.text.primary));
      const readout = label.closest<HTMLElement>('[style*="border-top-color"]');
      expect(cssColor(readout?.style.borderTopColor ?? '')).toBe(
        cssColor(tones[MACRO_TONES[macro]].fill)
      );
      expect(readout?.style.paddingRight).toBe(readout?.style.paddingLeft);
      expect(label.closest('[role="button"]')).toBeNull();
    }

    expect(screen.getByText('180currentGoalsCard.g').style.fontStyle).toBe('italic');
    expect(screen.getByText('200currentGoalsCard.g').style.fontStyle).toBe('italic');
    expect(screen.getByText('65currentGoalsCard.g').style.fontStyle).toBe('italic');

    const infoInk = tones[SKIN_BOX_TONES.info].ink;
    expect(container.querySelector('[data-icon="Scale"]')?.getAttribute('data-color')).toBe(
      infoInk
    );
    expect(container.querySelector('[data-icon="Percent"]')?.getAttribute('data-color')).toBe(
      infoInk
    );
    expect(container.querySelector('[data-icon="Activity"]')?.getAttribute('data-color')).toBe(
      infoInk
    );
    expect(container.querySelector('[data-icon="Calculator"]')?.getAttribute('data-color')).toBe(
      infoInk
    );

    expect(screen.getByText(/75/).style.fontStyle).toBe('italic');
    expect(screen.getByText(/12.5/).style.fontStyle).toBe('italic');
    expect(screen.getByText('21.4').style.fontStyle).toBe('italic');
    expect(screen.getByText('23.2').style.fontStyle).toBe('italic');
  });
});

describe('GoalHistoryCard skin', () => {
  const historyGoal = {
    id: 'g1',
    dateRange: 'Jan 1 - Feb 1',
    phase: 'bulking' as const,
    calories: 2800,
    protein: 190,
    carbs: 340,
    fat: 75,
    weight: 82,
    bodyFat: 15.0,
    isDynamic: false,
  };

  it('keeps flat timeline line and plain history circle without display font', () => {
    mockedTheme.mockReturnValue(depth);
    const { container } = render(<GoalHistoryCard goal={historyGoal} index={0} isLast={false} />);

    const line = Array.from(container.querySelectorAll('div')).find(
      (node) => node.style.width === '0.5px'
    );
    expect(line).toBeTruthy();
    expect(line!.style.backgroundColor).toBe(cssColor(depth.colors.border.brand));
    expect(screen.getByText(/2800/).style.fontStyle).not.toBe('italic');
    expect(container.querySelector('path')).toBeNull();
  });

  it('renders tilted lilac sticker, thick retro timeline line, and displayFont on retro', () => {
    mockedTheme.mockReturnValue(retro);
    const { container } = render(<GoalHistoryCard goal={historyGoal} index={1} isLast={false} />);
    const tones = retro.skin.tones!;

    expect(container.querySelector('[data-icon="History"]')?.getAttribute('data-color')).toBe(
      tones.lilac.ink
    );
    const tilted = Array.from(container.querySelectorAll('div')).find((node) =>
      node.style.transform?.includes('rotate(2deg)')
    );
    expect(tilted).toBeTruthy();

    const line = Array.from(container.querySelectorAll('div')).find(
      (node) =>
        node.style.width === `${retro.skin.outline.regular}px` &&
        node.style.backgroundColor === cssColor(tones.dark.plate)
    );
    expect(line).toBeTruthy();

    expect(screen.getByText(/2800/).style.fontStyle).toBe('italic');
    expect(screen.getByText(/82/).style.fontStyle).toBe('italic');
  });

  it('applies displayFont to dynamic title on retro', () => {
    mockedTheme.mockReturnValue(retro);
    render(<GoalHistoryCard goal={{ ...historyGoal, isDynamic: true }} index={0} isLast />);
    expect(screen.getByText('goalHistoryCard.dynamic').style.fontStyle).toBe('italic');
  });
});

describe('CurrentExerciseGoalCard skin', () => {
  const oneRmGoal = {
    id: 'ex-1',
    goalType: '1rm',
    exerciseNameSnapshot: 'Bench Press',
    targetWeight: 120,
    targetSessionsPerWeek: null,
  } as unknown as ExerciseGoal;

  const consistencyGoal = {
    id: 'ex-2',
    goalType: 'consistency',
    exerciseNameSnapshot: 'Consistency',
    targetWeight: null,
    targetSessionsPerWeek: 4,
  } as unknown as ExerciseGoal;

  beforeEach(() => {
    mockedProgress.mockReturnValue({
      projection: {
        status: 'on_track',
        progressPercent: 60,
        currentEstimated1RM: 100,
        deltaFromBaseline: 5,
        projectedWeeks: 4,
        projectedDate: new Date('2026-06-01'),
      },
      sessionsThisWeek: 3,
      recalculateBaseline: jest.fn(),
      isLoading: false,
      currentBaseline1rm: 95,
      recentAverage1RM: 100,
      dataPoints: [],
    } as unknown as ReturnType<typeof useExerciseGoalProgress>);
  });

  it('keeps flat Dumbbell wrapper and thin progress bar on flat skin', () => {
    mockedTheme.mockReturnValue(depth);
    const { container } = render(<CurrentExerciseGoalCard goal={oneRmGoal} />);

    expect(container.querySelector('[data-icon="Dumbbell"]')?.getAttribute('data-color')).toBe(
      depth.colors.accent.primary
    );
    expect(screen.getByText('60%').style.fontStyle).not.toBe('italic');
    expect(container.querySelector('path')).toBeNull();
  });

  it('renders retro stickers, displayFont values, and chunky outlined progress bar on retro', () => {
    mockedTheme.mockReturnValue(retro);
    const tones = retro.skin.tones!;

    const { container, rerender } = render(<CurrentExerciseGoalCard goal={oneRmGoal} />);
    expect(container.querySelector('[data-icon="Dumbbell"]')?.getAttribute('data-color')).toBe(
      tones.primary.ink
    );
    expect(
      Array.from(container.querySelectorAll('div')).some((node) =>
        node.style.transform?.includes('rotate(-3deg)')
      )
    ).toBe(true);
    expect(screen.getByText('60%').style.fontStyle).toBe('italic');
    expect(screen.getByText(/100/).style.fontStyle).toBe('italic');

    const retroFill = Array.from(container.querySelectorAll('div')).find(
      (node) =>
        node.style.width === '60%' &&
        node.style.backgroundColor === cssColor(tones.primary.fill) &&
        node.style.borderRightWidth === `${retro.skin.outline.regular}px`
    );
    expect(retroFill).toBeTruthy();

    rerender(<CurrentExerciseGoalCard goal={consistencyGoal} />);
    expect(container.querySelector('[data-icon="Dumbbell"]')?.getAttribute('data-color')).toBe(
      tones.cyan.ink
    );
    expect(
      Array.from(container.querySelectorAll('div')).some((node) =>
        node.style.transform?.includes('rotate(3deg)')
      )
    ).toBe(true);
  });
});
