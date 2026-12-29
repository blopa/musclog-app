/**
 * @jest-environment jsdom
 */

import { render, screen } from '@testing-library/react';

import { ProgressInsightsSection } from '@/components/progress/ProgressInsightsSection';
import type { ProgressInsights } from '@/database/services/ProgressService';
import { useTheme } from '@/hooks/useTheme';
import { THEMES } from '@/theme';

jest.mock('@/lang/lang', () => ({
  __esModule: true,
  LANGUAGE_MULTIPLIERS: {},
  default: { t: (key: string) => key, language: 'en-US', resolvedLanguage: 'en-US' },
}));
jest.mock('@/hooks/useTheme', () => ({ useTheme: jest.fn() }));
jest.mock('@/hooks/useFormatAppNumber', () => ({
  useFormatAppNumber: () => ({ formatDecimal: (value: number) => String(value) }),
}));
jest.mock('@/hooks/useEnergyUnit', () => ({
  useEnergyUnit: () => ({ formatEnergy: (value: number) => String(value), unitLabel: 'kcal' }),
}));
let mockIntuitiveEatingMode = false;
jest.mock('@/hooks/useSettings', () => ({
  useSettings: () => ({ intuitiveEatingMode: mockIntuitiveEatingMode }),
}));
let mockNutritionLocked = false;
jest.mock('@/context/AppLockContext', () => ({
  useAppLock: () => ({ isLocked: (area: string) => area === 'nutrition' && mockNutritionLocked }),
}));
jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));
jest.mock('platework/src/components/GenericCard', () => ({
  GenericCard: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
jest.mock('platework/src/skin/FlexRules', () => ({
  FlexRules: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
jest.mock('platework/src/skin/PlatedSectionHeading', () => ({
  PlatedSectionHeading: ({ label }: { label: string }) => <h2>{label}</h2>,
}));
jest.mock('platework/src/skin/PlatedStatTile', () => ({
  PlatedStatTile: ({ label, value, tone }: { label: string; value: string; tone: string }) => (
    <div data-testid={label} data-tone={tone}>
      {label} {value}
    </div>
  ),
}));

const mockedTheme = jest.mocked(useTheme);
const depth = THEMES['kinetic-depth'];
const retro = THEMES['kinetic-retro'];

const insights: ProgressInsights = {
  tdee: 2500,
  empiricalTdee: 2400,
  statisticalTdee: 2500,
  weightChangeWeekly: 0.5,
  leanBodyMassChange: -0.25,
  fatMassChange: -0.75,
  targetWeights: { bf5: 70, bf10: 74, bf15: 78, bf20: 83 },
  averageIntake: {
    calories: 2100,
    protein: 150,
    carbs: 220,
    fat: 60,
    fiber: 30,
    dayCount: 7,
  },
} as unknown as ProgressInsights;

const toneOf = (label: string) => screen.getByTestId(label).getAttribute('data-tone');

describe('ProgressInsightsSection', () => {
  beforeEach(() => {
    mockIntuitiveEatingMode = false;
    mockNutritionLocked = false;
    mockedTheme.mockReturnValue(depth);
  });

  it.each([
    ['intuitive mode is on', () => (mockIntuitiveEatingMode = true)],
    ['nutrition is locked', () => (mockNutritionLocked = true)],
  ])('leaves the average intake out when %s', (_name, hide) => {
    hide();
    const { container } = render(<ProgressInsightsSection insights={insights} />);
    const text = container.textContent ?? '';

    expect(text).not.toContain('progress.averageIntakeTitle');
    expect(text).not.toContain('2100');
    expect(text).toContain('progress.metabolicSummary');
  });

  it('colours body changes by whether they help, on the plated skin', () => {
    mockedTheme.mockReturnValue(retro);
    const { rerender } = render(<ProgressInsightsSection insights={insights} />);

    expect(toneOf('progress.weeklyWeightChange')).toBe('pink');
    expect(toneOf('progress.fatMassChange')).toBe('primary');
    expect(toneOf('progress.leanMassChange')).toBe('pink');

    rerender(
      <ProgressInsightsSection
        insights={{
          ...insights,
          weightChangeWeekly: -0.5,
          fatMassChange: 0.75,
          leanBodyMassChange: 0.25,
        }}
      />
    );

    expect(toneOf('progress.weeklyWeightChange')).toBe('primary');
    expect(toneOf('progress.fatMassChange')).toBe('pink');
    expect(toneOf('progress.leanMassChange')).toBe('primary');
  });

  it.each([
    ['flat', depth],
    ['plated', retro],
  ])('shows the same figures on the %s skin', (_name, theme) => {
    mockedTheme.mockReturnValue(theme);
    const { container } = render(<ProgressInsightsSection insights={insights} />);
    const text = container.textContent ?? '';

    for (const piece of [
      'progress.averageIntakeTitle',
      'progress.averageIntakeSubtitle',
      'progress.nutritionView.calories',
      '2100',
      'progress.averageIntakeProtein',
      '150',
      'progress.averageIntakeCarbs',
      '220',
      'progress.averageIntakeFat',
      '60',
      'progress.averageIntakeFiber',
      '30',
      'progress.metabolicSummary',
      '2400',
      '2500',
      '+0.5',
      '-0.75',
      '-0.25',
      'progress.bodyFatGoalWeights',
      '5%',
      '10%',
      '15%',
      '20%',
      '70',
      '74',
      '78',
      '83',
    ]) {
      expect(text).toContain(piece);
    }
  });
});
