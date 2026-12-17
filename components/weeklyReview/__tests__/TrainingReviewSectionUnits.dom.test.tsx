/** @jest-environment jsdom */
import { render, screen } from '@testing-library/react';
import fs from 'fs';
import path from 'path';
import React from 'react';

import { TrainingReviewSection } from '@/components/weeklyReview/TrainingReviewSection';
import type { Units } from '@/constants/settings';
import { formatDisplayWeightKg } from '@/utils/formatDisplayWeight';
import { kgToDisplay } from '@/utils/unitConversion';
import { getWeightUnitI18nKey } from '@/utils/units';

const mockUnitOverrides: Record<string, Units> = {};
let mockAccountUnits: Units = 'metric';

jest.mock('@/lang/lang', () => ({
  __esModule: true,
  default: { t: (key: string) => key, language: 'en-US', resolvedLanguage: 'en-US' },
}));
jest.mock('react-i18next', () => {
  const value = {
    t: (key: string) => key,
    i18n: { language: 'en-US', resolvedLanguage: 'en-US' },
  };
  return { useTranslation: () => value };
});
jest.mock('@/hooks/useTheme', () => ({ useTheme: () => require('@/theme').darkTheme }));
jest.mock('@/hooks/useSettings', () => ({
  useSettings: () => ({ units: mockAccountUnits, trackingFocus: 'both' }),
}));
jest.mock('@/hooks/useExerciseUserSettings', () => ({
  useExerciseUserSettings: () => ({
    unitsFor: (exerciseId: string | undefined) =>
      (exerciseId && mockUnitOverrides[exerciseId]) || mockAccountUnits,
  }),
}));
jest.mock('@/hooks/useFormatAppNumber', () => {
  const value = {
    formatDecimal: (v: number) => String(v),
    formatInteger: (v: number) => String(v),
  };
  return { useFormatAppNumber: () => value };
});
jest.mock('@/components/skin/SkinBox', () => ({
  SkinBox: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
}));
jest.mock('@/components/skin/Sticker', () => ({
  Sticker: () => null,
}));
jest.mock('@/components/StatStrip', () => ({ StatStrip: () => null }));
jest.mock('@/components/theme/Button', () => ({ Button: () => null }));
jest.mock('@/components/theme/TextButton', () => ({ TextButton: () => null }));
jest.mock('@/components/theme/ListRow', () => ({ ListRow: () => null }));
jest.mock('@/components/weeklyReview/ComebackCheckinPrompt', () => ({
  ComebackCheckinPrompt: () => null,
}));
jest.mock('@/components/workout/WorkoutRecommendationList', () => ({
  WorkoutRecommendationList: () => null,
}));

const WEIGHT_KG = 100;

function recordRow(exerciseId: string, exerciseName: string) {
  return {
    exerciseId,
    exerciseName,
    type: 'weight',
    newRecord: { weight: WEIGHT_KG, reps: 5 },
  };
}

function overviewWith(records: ReturnType<typeof recordRow>[]) {
  return {
    activity: {
      workouts: 1,
      everWorkout: true,
      foodLogs: 0,
      everFood: false,
      weighIns: 0,
    },
    canDecide: false,
    training: {
      workouts: [],
      workingSets: 0,
      volume: 0,
      records,
      reviewedAt: null,
      decision: null,
      canDecide: false,
      comebackCheckin: null,
      targets: [],
      proposal: { recommended: 'progress', goals: [], reasons: [] },
    },
  } as unknown as React.ComponentProps<typeof TrainingReviewSection>['data'];
}

function renderSection(records: ReturnType<typeof recordRow>[]) {
  const noop = jest.fn();
  return render(
    <TrainingReviewSection
      data={overviewWith(records)}
      busy={false}
      onDecide={noop}
      onComebackCheckin={noop}
      onChangeConsistencyGoal={noop}
      onOpenGoals={noop}
      onPreviewNext={noop}
      onEditPlan={noop}
      onLogWorkout={noop}
    />
  );
}

function expectedRowText(units: Units) {
  return `${formatDisplayWeightKg('en-US', units, WEIGHT_KG)} ${getWeightUnitI18nKey(units)} × 5`;
}

describe('TrainingReviewSection per-exercise weight units', () => {
  beforeEach(() => {
    mockAccountUnits = 'metric';
    for (const key of Object.keys(mockUnitOverrides)) {
      delete mockUnitOverrides[key];
    }
  });

  it('shows each row in its own resolved unit for the same kilogram weight', () => {
    mockUnitOverrides['ex-lb'] = 'imperial';
    mockUnitOverrides['ex-kg'] = 'metric';
    mockAccountUnits = 'metric';

    renderSection([recordRow('ex-lb', 'Row Lbs'), recordRow('ex-kg', 'Row Kg')]);

    const lbText = expectedRowText('imperial');
    const kgText = expectedRowText('metric');
    expect(lbText).not.toBe(kgText);
    expect(kgToDisplay(WEIGHT_KG, 'imperial')).not.toBe(WEIGHT_KG);
    expect(screen.getByText(lbText)).toBeTruthy();
    expect(screen.getByText(kgText)).toBeTruthy();
  });

  it('falls back to the account unit when an exercise has no override', () => {
    mockAccountUnits = 'imperial';
    mockUnitOverrides['ex-kg'] = 'metric';

    renderSection([recordRow('ex-plain', 'Plain')]);

    expect(screen.getByText(expectedRowText('imperial'))).toBeTruthy();
    expect(screen.queryByText(expectedRowText('metric'))).toBeNull();
  });
});

describe('weeklyReview.macros.totalCalories locale copy', () => {
  const localesDir = path.resolve(__dirname, '../../../lang/locales');
  const localeFolders = fs
    .readdirSync(localesDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name);

  it('finds locale folders', () => {
    expect(localeFolders.length).toBeGreaterThan(0);
  });

  it.each(localeFolders)('%s uses {{unit}} and no hardcoded kcal', (locale) => {
    const file = path.join(localesDir, locale, 'workoutSession.json');
    const json = JSON.parse(fs.readFileSync(file, 'utf8'));
    const value: unknown = json.weeklyReview?.macros?.totalCalories;
    expect(typeof value).toBe('string');
    const text = value as string;
    expect(text).toContain('{{unit}}');
    expect(text).not.toMatch(/kcal/i);
    expect(text).not.toContain('ккал');
  });
});
