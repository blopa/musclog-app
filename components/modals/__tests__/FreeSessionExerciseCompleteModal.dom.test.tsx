/**
 * @jest-environment jsdom
 */

import { render, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';

import { FreeSessionExerciseCompleteModal } from '@/components/modals/FreeSessionExerciseCompleteModal';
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
  useFormatAppNumber: () => ({ formatInteger: String, formatDecimal: String }),
}));
jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));
jest.mock('@/database/services/UserMetricService', () => ({
  UserMetricService: { getUserBodyWeightKgForVolume: () => Promise.resolve(80) },
}));
jest.mock('@/components/modals/FullScreenModal', () => ({
  FullScreenModal: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));
jest.mock('@/components/theme/Button', () => ({
  Button: ({ label }: { label: string }) => <button>{label}</button>,
}));
jest.mock('lucide-react-native', () => {
  const icon = (name: string) => () => require('react').createElement('svg', { 'data-icon': name });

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
    Path: host('path'),
    Polygon: host('polygon'),
    Rect: host('rect'),
  };
});

const mockedTheme = jest.mocked(useTheme);

const imageUrl = 'https://example.com/bench.jpg';

describe('FreeSessionExerciseCompleteModal', () => {
  it.each([
    ['flat', THEMES['kinetic-depth']],
    ['plated', THEMES['kinetic-retro']],
  ])('shows the exercise photo on the %s skin', async (_name, theme) => {
    mockedTheme.mockReturnValue(theme);
    const { container } = render(
      <FreeSessionExerciseCompleteModal
        visible
        onClose={jest.fn()}
        exerciseName="Bench Press"
        exerciseId="ex-bench"
        sets={[]}
        units="metric"
        exerciseImageUrl={imageUrl}
        onAddNextExercise={jest.fn()}
        onFinishWorkout={jest.fn()}
      />
    );

    await waitFor(() => expect(container.querySelector(`img[src="${imageUrl}"]`)).not.toBeNull());
  });
});
