/**
 * @jest-environment jsdom
 */

import { render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';

import { type ExerciseData, ExerciseItem } from '@/components/WorkoutHistoryExerciseItem';
import { useTheme } from '@/hooks/useTheme';
import { THEMES } from '@/theme';

jest.mock('@/lang/lang', () => ({
  __esModule: true,
  LANGUAGE_MULTIPLIERS: {},
  default: { t: (key: string) => key, language: 'en-US', resolvedLanguage: 'en-US' },
}));
jest.mock('@/hooks/useTheme', () => ({ useTheme: jest.fn() }));
jest.mock('platework/src/hooks/useDisplayFont', () => ({ useDisplayFont: () => ({}) }));
jest.mock('@/hooks/useFormatAppNumber', () => ({
  useFormatAppNumber: () => ({ formatInteger: String, formatRoundedDecimal: String }),
}));
jest.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, options?: { number?: number }) =>
      options?.number === undefined ? key : `${key}:${options.number}`,
  }),
}));
jest.mock('lucide-react-native', () => ({
  __esModule: true,
  Check: () => null,
  StickyNote: () => null,
}));
jest.mock('react-native-svg', () => {
  const host =
    (tag: string) =>
    ({ children, ...props }: { children?: ReactNode } & Record<string, unknown>) =>
      require('react').createElement(tag, props, children);

  return {
    __esModule: true,
    default: host('svg'),
    Path: host('path'),
    Polygon: host('polygon'),
    Rect: host('rect'),
  };
});

const mockedTheme = jest.mocked(useTheme);
const depth = THEMES['kinetic-depth'];
const retro = THEMES['kinetic-retro'];

const set = (setNumber: number, extra: Partial<ExerciseData['sets'][number]> = {}) => ({
  setNumber,
  isWarmup: false,
  weight: 60,
  reps: 8,
  partials: 0,
  isCurrent: false,
  isSkipped: false,
  ...extra,
});

const exercise = {
  id: 'ex-bench',
  name: 'Bench Press',
  time: '9:00 AM',
  exerciseNumber: 1,
  sets: [set(1), set(2, { isCurrent: true })],
  setProgress: [100, 50],
} as ExerciseData;

const normalized = (color: string) => {
  const element = document.createElement('div');
  element.style.backgroundColor = color;

  return element.style.backgroundColor;
};

const progressOf = (number: number) => {
  const label = screen.getByText(`workoutHistory.set:${number}`);
  const fill = label.previousElementSibling?.firstElementChild as HTMLElement;

  return { label, fill: fill.style.backgroundColor };
};

describe('ExerciseItem set progress', () => {
  it.each([
    ['flat', depth, depth.colors.accent.primary, depth.colors.status.info],
    ['plated', retro, retro.skin.tones.yellow!.fill, retro.skin.tones.cyan!.fill],
  ])('marks the current set on the %s skin', (_name, theme, currentFill, doneFill) => {
    mockedTheme.mockReturnValue(theme);
    render(<ExerciseItem exercise={exercise} isLast />);

    expect(progressOf(1).fill).toBe(normalized(currentFill === doneFill ? '' : doneFill));
    expect(progressOf(2).fill).toBe(normalized(currentFill));
    expect(progressOf(2).label.style.fontWeight || progressOf(2).label.className).toMatch(/bold/);
    expect(progressOf(1).label.style.fontWeight || progressOf(1).label.className).not.toMatch(
      /(^|\s)(font-)?bold(\s|$)/
    );
  });
});

describe('plated set rows', () => {
  it('shows set details and hides partials in preview', () => {
    mockedTheme.mockReturnValue(retro);
    const rowsExercise = {
      ...exercise,
      sets: [
        set(1, { isWarmup: true, weight: 20, reps: 12 }),
        set(2, { weight: 60, reps: 8, partials: 2, setNote: 'Back-off set', isCurrent: true }),
        set(3, { weight: 70, reps: 6, partials: 1, isSkipped: true, isCurrent: true }),
        set(4, { weight: 80, reps: 4, partials: 0 }),
      ],
      setProgress: [100, 50, 25, 0],
    } as ExerciseData;

    const { rerender } = render(<ExerciseItem exercise={rowsExercise} isLast />);
    expect(screen.getByText('W')).toBeTruthy();
    expect(screen.getByText('20').textContent).toMatch(/20\s*workoutSession\.kg/);
    expect(screen.getByText('workoutSession.partials')).toBeTruthy();
    const note = screen.getByTestId('set-note');
    expect(note.contains(screen.getByText('Back-off set'))).toBe(true);
    const rowSurface = note.parentElement;
    expect(rowSurface?.style.backgroundColor).toBe(normalized(retro.skin.tones.yellow!.fill));
    expect(rowSurface?.contains(screen.getByText('+2'))).toBe(true);
    expect(rowSurface?.contains(screen.getByText('+1'))).toBe(false);
    expect(screen.getByText('70').getAttribute('style')).toContain('line-through');
    expect(screen.getByText('6').getAttribute('style')).toContain('line-through');
    expect(screen.getByText('+1').getAttribute('style')).toContain('line-through');
    expect(progressOf(2).label.style.fontWeight || progressOf(2).label.className).toMatch(/bold/);
    expect(progressOf(3).label.style.fontWeight || progressOf(3).label.className).not.toMatch(
      /bold/
    );

    rerender(<ExerciseItem exercise={rowsExercise} isLast isPreview />);
    expect(screen.queryByText('workoutSession.partials')).toBeNull();
    expect(screen.queryByText('+2')).toBeNull();
    expect(screen.queryByText('+1')).toBeNull();
    expect(screen.getByText('20').textContent).toMatch(/20\s*workoutSession\.kg/);
    expect(screen.getByText('Back-off set')).toBeTruthy();
  });
});
