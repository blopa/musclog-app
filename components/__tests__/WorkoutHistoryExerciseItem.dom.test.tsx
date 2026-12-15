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
jest.mock('@/hooks/useDisplayFont', () => ({ useDisplayFont: () => ({}) }));
jest.mock('@/hooks/useFormatAppNumber', () => ({
  useFormatAppNumber: () => ({ formatInteger: String, formatRoundedDecimal: String }),
}));
jest.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, options?: { number?: number }) =>
      options?.number === undefined ? key : `${key}:${options.number}`,
  }),
}));
jest.mock('lucide-react-native', () => ({ __esModule: true, Check: () => null }));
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
