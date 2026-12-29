/**
 * @jest-environment jsdom
 */

import { fireEvent, render, screen } from '@testing-library/react';
import React from 'react';

import { DietBalanceCard } from '@/components/progress/DietBalanceCard';
import { useDietQuality } from '@/hooks/useDietQuality';
import { useEnergyUnit } from '@/hooks/useEnergyUnit';
import { useHidesIntake } from '@/hooks/useHidesIntake';
import { useSettings } from '@/hooks/useSettings';
import { useTheme } from '@/hooks/useTheme';
import { resolveTheme, THEMES } from '@/theme';
import type {
  DietQualityComponentResult,
  DietQualityMicroResult,
  DietQualityScoreSummary,
  DietQualityWeeklyComparison,
} from '@/utils/dietQuality/types';

jest.mock('@/lang/lang', () => ({
  __esModule: true,
  DEFAULT_LANG: 'en-US',
  default: { language: 'en-US' },
}));

jest.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, opts?: Record<string, unknown>) =>
      opts && Object.keys(opts).length > 0 ? `${key}:${JSON.stringify(opts)}` : key,
    i18n: { language: 'en-US', resolvedLanguage: 'en-US' },
  }),
}));

jest.mock(
  '@/hooks/useDietQuality',
  () => ({
    useDietQuality: jest.fn(),
  }),
  { virtual: true }
);

jest.mock('@/hooks/useSettings', () => ({
  useSettings: jest.fn(),
}));

jest.mock('@/hooks/useHidesIntake', () => ({
  useHidesIntake: jest.fn(),
}));

jest.mock('@/hooks/useTheme', () => ({
  useTheme: jest.fn(),
}));

jest.mock('@/hooks/useEnergyUnit', () => ({
  useEnergyUnit: jest.fn(),
}));

jest.mock('@/hooks/useFormatAppNumber', () => ({
  useFormatAppNumber: () => ({
    locale: 'en-US',
    formatInteger: (v: number) => String(Math.round(v)),
    formatGroupedInteger: (v: number) => Math.round(v).toLocaleString('en-US'),
    formatDecimal: (v: number, d = 1) => Number(v.toFixed(d)).toString(),
    formatNumber: (v: number) => String(v),
    formatRoundedDecimal: (v: number, d = 1) => Number(v.toFixed(d)).toString(),
  }),
}));

jest.mock('@/components/modals/FullScreenModal', () => ({
  FullScreenModal: ({
    visible,
    title,
    subtitle,
    children,
  }: {
    visible: boolean;
    title: string;
    subtitle?: string;
    children: React.ReactNode;
  }) =>
    visible ? (
      <div data-testid="diet-balance-detail-modal" data-title={title} data-subtitle={subtitle}>
        {children}
      </div>
    ) : null,
}));

jest.mock('platework/src/components/GenericCard', () => ({
  GenericCard: ({ children }: { children: React.ReactNode }) => (
    <div data-testid="generic-card">{children}</div>
  ),
}));

jest.mock('platework/src/skin/PlatedBandCard', () => ({
  PlatedBandCard: ({
    title,
    subtitle,
    trailing,
    children,
  }: {
    title: string;
    subtitle?: string;
    trailing?: React.ReactNode;
    children: React.ReactNode;
  }) => (
    <div data-testid="plated-band-card" data-title={title} data-subtitle={subtitle}>
      {trailing}
      {children}
    </div>
  ),
}));

jest.mock('platework/src/skin/SkinBox', () => ({
  SkinPressable: ({
    children,
    onPress,
    testID,
  }: {
    children: React.ReactNode;
    onPress?: () => void;
    testID?: string;
  }) => (
    <button type="button" onClick={onPress} data-testid={testID}>
      {children}
    </button>
  ),
}));

jest.mock('lucide-react-native', () => ({
  ChevronRight: () => <span data-testid="chevron-right" />,
}));

const mockUseDietQuality = useDietQuality as jest.Mock;
const mockUseSettings = useSettings as jest.Mock;
const mockUseHidesIntake = useHidesIntake as jest.Mock;
const mockUseTheme = useTheme as jest.Mock;
const mockUseEnergyUnit = useEnergyUnit as jest.Mock;

function makeMicros(knownCount: number): DietQualityMicroResult[] {
  const specs: Array<{ key: DietQualityMicroResult['key']; unit: 'mg' | 'mcg'; target: number }> = [
    { key: 'potassium', unit: 'mg', target: 3400 },
    { key: 'calcium', unit: 'mg', target: 1000 },
    { key: 'iron', unit: 'mg', target: 8 },
    { key: 'magnesium', unit: 'mg', target: 400 },
    { key: 'zinc', unit: 'mg', target: 11 },
    { key: 'vitaminA', unit: 'mcg', target: 900 },
    { key: 'vitaminC', unit: 'mg', target: 90 },
    { key: 'vitaminD', unit: 'mcg', target: 15 },
    { key: 'vitaminE', unit: 'mg', target: 15 },
    { key: 'vitaminK', unit: 'mcg', target: 120 },
    { key: 'vitaminB12', unit: 'mcg', target: 2.4 },
    { key: 'folate', unit: 'mcg', target: 400 },
  ];

  return specs.map((spec, index) => {
    const known = index < knownCount;
    const ratio = index === 0 ? 0.35 : 0.85;
    return {
      key: spec.key,
      unit: spec.unit,
      targetDisplay: spec.target,
      targetGrams: spec.unit === 'mg' ? spec.target * 1e-3 : spec.target * 1e-6,
      coverageShare: known ? 0.9 : 0.2,
      known,
      dailyIntakeDisplay: known ? spec.target * ratio : null,
      adequacyRatio: known ? ratio : null,
      cappedRatio: known ? Math.min(1, ratio) : null,
    };
  });
}

function makeComponents(
  unknownIds: Array<DietQualityComponentResult['id']> = []
): DietQualityComponentResult[] {
  const base: DietQualityComponentResult[] = [
    {
      id: 'fiber',
      maxPoints: 25,
      coverageShare: 0.92,
      known: true,
      earnedPoints: 18.5,
      value: 10.4,
    },
    {
      id: 'micros',
      maxPoints: 20,
      coverageShare: 0.75,
      known: true,
      earnedPoints: 15,
      value: 75,
      microsTrackedCount: 9,
      microsTotalCount: 12,
    },
    {
      id: 'saturatedFat',
      maxPoints: 15,
      coverageShare: 0.88,
      known: true,
      earnedPoints: 12,
      value: 9.2,
    },
    {
      id: 'sodium',
      maxPoints: 20,
      coverageShare: 0.85,
      known: true,
      earnedPoints: 14,
      value: 1350,
    },
    { id: 'sugar', maxPoints: 10, coverageShare: 0.9, known: true, earnedPoints: 8, value: 11.5 },
    {
      id: 'protein',
      maxPoints: 10,
      coverageShare: 0.95,
      known: true,
      earnedPoints: 9,
      value: 1.5,
      proteinBasis: 'grams_per_kg',
    },
  ];

  return base.map((component) =>
    unknownIds.includes(component.id)
      ? {
          ...component,
          coverageShare: 0.3,
          known: false,
          earnedPoints: null,
          value: null,
        }
      : component
  );
}

function makeSummary(overrides: Partial<DietQualityScoreSummary> = {}): DietQualityScoreSummary {
  return {
    status: 'scored',
    score: 81,
    band: 'strong',
    coverageBadge: 'high',
    earnedPoints: 76.5,
    judgedPoints: 90,
    totalPossiblePoints: 100,
    eligibleDayCount: 5,
    minEligibleDays: 4,
    loggedDayCount: 6,
    totalEligibleCalories: 10500,
    aiEstimatedShare: 0,
    includesAiEstimates: false,
    components: makeComponents(),
    micros: makeMicros(9),
    topOpportunity: 'fiber',
    missingComponents: [],
    topMissingFoods: [],
    lowMicroCallouts: [],
    ...overrides,
  };
}

function makeComparison(
  currentOverrides: Partial<DietQualityScoreSummary> = {}
): DietQualityWeeklyComparison {
  return {
    current: makeSummary(currentOverrides),
    previous: makeSummary({ score: 75, band: 'solid' }),
    trend: { previousScore: 75, delta: 6, direction: 'up' },
  };
}

describe('DietBalanceCard', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockUseSettings.mockReturnValue({
      showDietBalance: true,
      trackingFocus: 'both',
    });
    mockUseHidesIntake.mockReturnValue(false);
    mockUseTheme.mockReturnValue(THEMES['kinetic-depth']);
    mockUseEnergyUnit.mockReturnValue({
      energyUnit: 'kcal',
      unitLabel: 'kcal',
      formatEnergy: (kcal: number) => Math.round(kcal).toLocaleString('en-US'),
      formatEnergyWithUnit: (kcal: number) => `${Math.round(kcal).toLocaleString('en-US')} kcal`,
    });
  });

  it('renders scored state with score, band, coverage badge, trend, unknown component label, and top opportunity', () => {
    mockUseDietQuality.mockReturnValue({
      isLoading: false,
      comparison: makeComparison({
        score: 76,
        band: 'solid',
        coverageBadge: 'partial',
        judgedPoints: 80,
        components: makeComponents(['sodium']),
        topOpportunity: 'fiber',
      }),
    });

    render(<DietBalanceCard />);

    expect(mockUseDietQuality).toHaveBeenCalledWith({ enabled: true });
    expect(screen.getByText('76')).toBeTruthy();
    expect(screen.getByText('dietBalance.bands.solid')).toBeTruthy();
    expect(
      screen.getByText('dietBalance.coverage.partial:{"judged":"80","total":"100"}')
    ).toBeTruthy();
    expect(screen.getByText('dietBalance.trend.up:{"points":"6"}')).toBeTruthy();
    expect(screen.getByText('dietBalance.components.fiber')).toBeTruthy();
    expect(screen.getByText('dietBalance.notTracked')).toBeTruthy();
    expect(screen.getByText('dietBalance.opportunityPrefix')).toBeTruthy();
    expect(screen.getByText('dietBalance.opportunities.fiber')).toBeTruthy();
  });

  it('renders insufficient_days state with formatted energy floor and tracked-so-far components', () => {
    mockUseEnergyUnit.mockReturnValue({
      energyUnit: 'kj',
      unitLabel: 'kJ',
      formatEnergy: () => '4,184',
      formatEnergyWithUnit: () => '4,184 kJ',
    });
    mockUseDietQuality.mockReturnValue({
      isLoading: false,
      comparison: {
        current: makeSummary({
          status: 'insufficient_days',
          score: null,
          band: null,
          coverageBadge: null,
          eligibleDayCount: 2,
          minEligibleDays: 4,
          components: makeComponents(['micros', 'sodium', 'sugar']),
        }),
        previous: makeSummary({ status: 'insufficient_days', score: null, band: null }),
        trend: null,
      },
    });

    render(<DietBalanceCard />);

    expect(screen.getByText('dietBalance.insufficientDays.title')).toBeTruthy();
    expect(
      screen.getByText(
        'dietBalance.insufficientDays.progress:{"current":"2","required":"4","minEnergy":"4,184 kJ"}'
      )
    ).toBeTruthy();
    expect(screen.getByText('dietBalance.insufficientDays.knownSoFar')).toBeTruthy();
    expect(screen.getByText('dietBalance.components.fiber')).toBeTruthy();
    expect(screen.queryByText('dietBalance.components.sodium')).toBeNull();
  });

  it('renders insufficient_coverage state with known components, missing nutrients, and topMissingFoods', () => {
    mockUseDietQuality.mockReturnValue({
      isLoading: false,
      comparison: {
        current: makeSummary({
          status: 'insufficient_coverage',
          score: null,
          band: null,
          coverageBadge: null,
          judgedPoints: 45,
          components: makeComponents(['fiber', 'micros', 'sodium']),
          missingComponents: ['fiber', 'sodium'],
          topMissingFoods: [
            {
              foodId: 'food-1',
              foodName: 'Homemade Soup',
              calories: 480,
              missingComponents: ['fiber', 'sodium'],
            },
            {
              foodId: 'food-2',
              foodName: 'Takeaway Wrap',
              calories: 620,
              missingComponents: ['sodium'],
            },
          ],
        }),
        previous: makeSummary({ status: 'insufficient_coverage', score: null, band: null }),
        trend: null,
      },
    });

    render(<DietBalanceCard />);

    expect(screen.getByText('dietBalance.insufficientCoverage.title')).toBeTruthy();
    expect(
      screen.getByText('dietBalance.insufficientCoverage.progress:{"judged":"45","required":"70"}')
    ).toBeTruthy();
    expect(screen.getByText('dietBalance.insufficientCoverage.missingNutrientsLabel')).toBeTruthy();
    expect(screen.getByText('dietBalance.insufficientCoverage.missingFoodsLabel')).toBeTruthy();
    expect(screen.getByText('Homemade Soup')).toBeTruthy();
    expect(screen.getByText('Takeaway Wrap')).toBeTruthy();
    expect(screen.getByText('dietBalance.components.protein')).toBeTruthy();
    expect(screen.getAllByText('dietBalance.notTracked').length).toBe(3);
  });

  it('renders nothing and passes enabled: false when showDietBalance is false', () => {
    mockUseSettings.mockReturnValue({
      showDietBalance: false,
      trackingFocus: 'both',
    });
    mockUseDietQuality.mockReturnValue({ isLoading: false, comparison: null });

    const { container } = render(<DietBalanceCard />);

    expect(mockUseDietQuality).toHaveBeenCalledWith({ enabled: false });
    expect(container.innerHTML).toBe('');
  });

  it('renders nothing and passes enabled: false when useHidesIntake returns true', () => {
    mockUseHidesIntake.mockReturnValue(true);
    mockUseDietQuality.mockReturnValue({ isLoading: false, comparison: null });

    const { container } = render(<DietBalanceCard />);

    expect(mockUseDietQuality).toHaveBeenCalledWith({ enabled: false });
    expect(container.innerHTML).toBe('');
  });

  it('renders nothing and passes enabled: false when trackingFocus is workout', () => {
    mockUseSettings.mockReturnValue({
      showDietBalance: true,
      trackingFocus: 'workout',
    });
    mockUseDietQuality.mockReturnValue({ isLoading: false, comparison: null });

    const { container } = render(<DietBalanceCard />);

    expect(mockUseDietQuality).toHaveBeenCalledWith({ enabled: false });
    expect(container.innerHTML).toBe('');
  });

  it('opens DietBalanceDetailModal with HealthDisclaimer, 12 micronutrients, and low-nutrient callouts', () => {
    mockUseDietQuality.mockReturnValue({
      isLoading: false,
      comparison: makeComparison({
        lowMicroCallouts: [
          {
            key: 'potassium',
            adequacyPercent: 35,
            dailyIntakeDisplay: 1190,
            targetDisplay: 3400,
            unit: 'mg',
          },
        ],
      }),
    });

    render(<DietBalanceCard />);

    expect(screen.queryByTestId('diet-balance-detail-modal')).toBeNull();
    fireEvent.click(screen.getByTestId('diet-balance-details-button'));

    const modal = screen.getByTestId('diet-balance-detail-modal');
    expect(modal).toBeTruthy();
    expect(screen.getByText('common.healthDisclaimer')).toBeTruthy();
    expect(screen.getByText('dietBalance.detail.lowCalloutsHeading')).toBeTruthy();
    expect(
      screen.getByText(
        'dietBalance.detail.lowCalloutRow:{"name":"dietBalance.microNames.potassium","percent":"35","intake":"1,190","target":"3,400","unit":"dietBalance.units.mg"}'
      )
    ).toBeTruthy();
    expect(screen.getByText('dietBalance.microNames.potassium')).toBeTruthy();
    expect(screen.getByText('dietBalance.microNames.folate')).toBeTruthy();
    expect(
      screen.getByText(
        'dietBalance.componentTargets.fiber:{"value":"10.4","energy":"1,000 kcal","target":"14"}'
      )
    ).toBeTruthy();
    expect(screen.getByText('dietBalance.detail.howItWorksBody')).toBeTruthy();
  });

  it('uses PlatedBandCard when plated skin is active', () => {
    mockUseTheme.mockReturnValue(resolveTheme('kinetic-depth', { isPlated: true }));
    mockUseDietQuality.mockReturnValue({
      isLoading: false,
      comparison: makeComparison(),
    });

    render(<DietBalanceCard />);

    expect(screen.getByTestId('plated-band-card')).toBeTruthy();
    expect(screen.queryByTestId('generic-card')).toBeNull();
  });

  it('renders nothing (no bottom margin spacer) when loading or comparison is empty, and wraps with 16px bottom margin when visible', () => {
    mockUseDietQuality.mockReturnValue({ isLoading: true, comparison: null });
    const loadingRender = render(<DietBalanceCard />);
    expect(loadingRender.container.innerHTML).toBe('');

    mockUseDietQuality.mockReturnValue({ isLoading: false, comparison: makeComparison() });
    const loadedRender = render(<DietBalanceCard />);
    const spacer = Array.from(loadedRender.container.querySelectorAll('div')).find(
      (node) => node.style.marginBottom === '16px'
    );
    expect(spacer).toBeTruthy();
  });

  it('says quietly that the score includes AI estimates, and how much in the details', () => {
    mockUseDietQuality.mockReturnValue({
      isLoading: false,
      comparison: makeComparison({ aiEstimatedShare: 0.32, includesAiEstimates: true }),
    });

    render(<DietBalanceCard />);

    expect(screen.getByText('dietBalance.coverage.high', { exact: false })).toBeTruthy();
    expect(screen.getByText('dietBalance.aiEstimates.included')).toBeTruthy();
    expect(screen.queryByText('dietBalance.aiEstimates.share', { exact: false })).toBeNull();

    fireEvent.click(screen.getByTestId('diet-balance-details-button'));

    expect(screen.getAllByText('dietBalance.aiEstimates.included')).toHaveLength(2);
    expect(screen.getByText('dietBalance.aiEstimates.share:{"percent":"32"}')).toBeTruthy();
  });

  it('shows the estimated badge instead of the quiet line when most data is estimated', () => {
    mockUseDietQuality.mockReturnValue({
      isLoading: false,
      comparison: makeComparison({
        coverageBadge: 'estimated',
        aiEstimatedShare: 0.8,
        includesAiEstimates: true,
      }),
    });

    render(<DietBalanceCard />);

    expect(screen.getByText('dietBalance.coverage.estimated', { exact: false })).toBeTruthy();
    expect(screen.queryByText('dietBalance.coverage.high', { exact: false })).toBeNull();
    expect(screen.queryByText('dietBalance.aiEstimates.included')).toBeNull();

    fireEvent.click(screen.getByTestId('diet-balance-details-button'));

    expect(screen.getByText('dietBalance.aiEstimates.share:{"percent":"80"}')).toBeTruthy();
  });

  it('says nothing about AI estimates when there are too few to matter', () => {
    mockUseDietQuality.mockReturnValue({ isLoading: false, comparison: makeComparison() });

    render(<DietBalanceCard />);
    fireEvent.click(screen.getByTestId('diet-balance-details-button'));

    expect(screen.queryByText('dietBalance.aiEstimates', { exact: false })).toBeNull();
  });

  it('groups untracked components into one tag list under a plated skin', () => {
    mockUseTheme.mockReturnValue(resolveTheme('kinetic-depth', { isPlated: true }));
    mockUseDietQuality.mockReturnValue({
      isLoading: false,
      comparison: makeComparison({
        status: 'insufficient_coverage',
        score: null,
        band: null,
        coverageBadge: null,
        judgedPoints: 35,
        components: makeComponents(['micros', 'sodium', 'sugar']),
        micros: makeMicros(12),
        missingComponents: ['micros', 'sodium', 'sugar'],
        topMissingFoods: [
          {
            foodId: 'food-1',
            foodName: 'Homemade Soup',
            calories: 480,
            missingComponents: ['sugar'],
          },
        ],
      }),
    });

    render(<DietBalanceCard />);

    expect(screen.getAllByText('dietBalance.notTracked')).toHaveLength(1);
    expect(screen.getByText('dietBalance.components.sodium')).toBeTruthy();
    expect(screen.getByText('Homemade Soup')).toBeTruthy();
    expect(screen.queryByText('dietBalance.insufficientCoverage.missingNutrientsLabel')).toBeNull();

    fireEvent.click(screen.getByTestId('diet-balance-details-button'));

    expect(screen.getAllByText('dietBalance.notTracked')).toHaveLength(4);
    expect(screen.getAllByText('Homemade Soup')).toHaveLength(2);
    expect(
      screen.getAllByTestId('plated-band-card').map((card) => card.getAttribute('data-title'))
    ).toEqual(expect.arrayContaining(['dietBalance.insufficientCoverage.title']));
  });

  it('names the band once in each plated view of a scored week', () => {
    mockUseTheme.mockReturnValue(resolveTheme('kinetic-depth', { isPlated: true }));
    mockUseDietQuality.mockReturnValue({ isLoading: false, comparison: makeComparison() });

    render(<DietBalanceCard />);

    expect(screen.getByText('81')).toBeTruthy();
    expect(screen.getAllByText('dietBalance.bands.strong')).toHaveLength(1);
    expect(screen.getByText('dietBalance.opportunities.fiber')).toBeTruthy();

    fireEvent.click(screen.getByTestId('diet-balance-details-button'));

    expect(screen.getAllByText('dietBalance.bands.strong')).toHaveLength(2);
    expect(
      screen.getByText('dietBalance.detail.scoredSummary:{"days":"5","judged":"90","total":"100"}')
    ).toBeTruthy();
  });
});
