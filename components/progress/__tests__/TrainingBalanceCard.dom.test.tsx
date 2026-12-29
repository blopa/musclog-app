/**
 * @jest-environment jsdom
 */

import { fireEvent, render, screen, within } from '@testing-library/react';
import React from 'react';

import { TrainingBalanceCard } from '@/components/progress/TrainingBalanceCard';
import { SETTINGS } from '@/constants/settingDefinitions';
import { SettingsService } from '@/database/services/SettingsService';
import { useSettings } from '@/hooks/useSettings';
import { useTheme } from '@/hooks/useTheme';
import { useTrainingBalance } from '@/hooks/useTrainingBalance';
import { resolveTheme, THEMES } from '@/theme';
import { trainingRules } from '@/utils/rules/training';
import { MAX_EXCLUDED_GROUPS, toggleExcludedGroup } from '@/utils/trainingBalance/muscleGroups';
import {
  TRAINING_BALANCE_GROUPS,
  type TrainingBalanceActivity,
  type TrainingBalanceGroup,
  type TrainingBalanceGroupResult,
  type TrainingBalanceLiftsPart,
  type TrainingBalancePart,
  type TrainingBalanceScored,
  type TrainingBalanceSummary,
} from '@/utils/trainingBalance/types';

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

jest.mock('@/hooks/useTrainingBalance', () => ({
  useTrainingBalance: jest.fn(),
}));

jest.mock('@/hooks/useSettings', () => ({
  useSettings: jest.fn(),
}));

jest.mock('@/database/services/SettingsService', () => ({
  SettingsService: {
    update: jest.fn(() => Promise.resolve()),
  },
}));

jest.mock('@/hooks/useTheme', () => ({
  useTheme: jest.fn(),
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
      <div data-testid="training-balance-detail-modal" data-title={title} data-subtitle={subtitle}>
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

jest.mock('platework/src/skin/PlatedList', () => ({
  PlatedList: ({ children }: { children: React.ReactNode }) => (
    <div data-testid="plated-list">{children}</div>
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

jest.mock('platework/src/components/Chip', () => ({
  Chip: ({
    label,
    selected,
    disabled,
    testID,
    onPress,
  }: {
    label: string;
    selected: boolean;
    disabled?: boolean;
    testID?: string;
    onPress?: () => void;
  }) => (
    <button
      type="button"
      data-testid={testID}
      aria-checked={selected}
      disabled={disabled}
      onClick={onPress}
    >
      {label}
    </button>
  ),
}));

jest.mock('platework/src/components/StatStrip', () => ({
  StatStrip: ({ items }: { items: Array<{ key: string; value: string; label: string }> }) => (
    <div data-testid="stat-strip">
      {items.map((item) => (
        <span key={item.key} data-testid={item.key}>
          {`${item.value} ${item.label}`}
        </span>
      ))}
    </div>
  ),
}));

jest.mock('lucide-react-native', () => ({
  ChevronRight: () => <span data-testid="chevron-right" />,
  Check: () => <span data-testid="check" />,
}));

const mockUseTrainingBalance = useTrainingBalance as jest.Mock;
const mockUseSettings = useSettings as jest.Mock;
const mockUseTheme = useTheme as jest.Mock;
const mockUpdate = SettingsService.update as unknown as jest.Mock;

const platedTheme = resolveTheme('kinetic-scope', { isPlated: true });

function makeGroups(
  wellCovered: readonly TrainingBalanceGroup[] = []
): TrainingBalanceGroupResult[] {
  return TRAINING_BALANCE_GROUPS.map((group) => {
    const covered = wellCovered.includes(group);
    return {
      group,
      totalSets: covered ? 12 : 2,
      weeklySets: covered ? 12 : 2,
      spreadCredit: covered ? 1 : 0.2,
      setsCredit: covered ? 1 : 0.2,
    };
  });
}

const knownLifts = {
  id: 'lifts',
  maxPoints: 30,
  known: true,
  earnedPoints: 12,
  compared: 4,
  holding: 3,
  easedForCut: false,
} satisfies TrainingBalanceLiftsPart;

function makeParts(lifts: TrainingBalanceLiftsPart = knownLifts): TrainingBalancePart[] {
  return [
    { id: 'spread', known: true, maxPoints: 40, earnedPoints: 30 },
    { id: 'sets', known: true, maxPoints: 30, earnedPoints: 25 },
    lifts,
  ];
}

function makeActivity(overrides: Partial<TrainingBalanceActivity> = {}): TrainingBalanceActivity {
  return {
    sessions: 3,
    days: 3,
    minutes: 150,
    distanceM: 0,
    weeklyMinutes: 150,
    ...overrides,
  };
}

function makeScored(overrides: Partial<TrainingBalanceScored> = {}): TrainingBalanceScored {
  return {
    status: 'scored',
    score: 72,
    band: 'solid',
    parts: makeParts(),
    weeklySetsTarget: 6,
    bonusPoints: 5,
    sessions: 9,
    trainedWeeks: 6,
    groups: makeGroups(['back', 'quads']),
    suggestion: null,
    activity: makeActivity(),
    ...overrides,
  };
}

function setSummary(
  summary: TrainingBalanceSummary | null,
  excludedGroups: TrainingBalanceGroup[] = []
) {
  mockUseTrainingBalance.mockReturnValue({ summary, excludedGroups });
}

describe('TrainingBalanceCard', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockUseSettings.mockReturnValue({
      showTrainingBalance: true,
      trackingFocus: 'both',
      units: 'kg',
    });
    mockUseTheme.mockReturnValue(THEMES['kinetic-depth']);
    setSummary(null);
  });

  describe('visibility', () => {
    it('renders nothing when the summary is null', () => {
      setSummary(null);

      const { container } = render(<TrainingBalanceCard />);

      expect(container.textContent).toBe('');
      expect(screen.queryByText('trainingBalance.title')).toBeNull();
    });

    it("renders nothing when the summary status is 'hidden'", () => {
      setSummary({ status: 'hidden' });

      const { container } = render(<TrainingBalanceCard />);

      expect(container.textContent).toBe('');
    });

    it('disables the hook when showTrainingBalance is false', () => {
      mockUseSettings.mockReturnValue({
        showTrainingBalance: false,
        trackingFocus: 'both',
        units: 'kg',
      });
      setSummary(null);

      render(<TrainingBalanceCard />);

      expect(mockUseTrainingBalance).toHaveBeenCalledWith({ enabled: false });
      expect(screen.queryByText('trainingBalance.title')).toBeNull();
    });

    it('disables the hook when tracking focus is nutrition only', () => {
      mockUseSettings.mockReturnValue({
        showTrainingBalance: true,
        trackingFocus: 'nutrition',
        units: 'kg',
      });
      setSummary(null);

      render(<TrainingBalanceCard />);

      expect(mockUseTrainingBalance).toHaveBeenCalledWith({ enabled: false });
      expect(screen.queryByText('trainingBalance.title')).toBeNull();
    });

    it('enables the hook when the card is shown and workouts are tracked', () => {
      setSummary(makeScored());

      render(<TrainingBalanceCard />);

      expect(mockUseTrainingBalance).toHaveBeenCalledWith({ enabled: true });
    });
  });

  describe('scored (flat skin)', () => {
    it('shows the score, band, sessions and the four part rows', () => {
      setSummary(makeScored());

      render(<TrainingBalanceCard />);

      expect(screen.getByText('trainingBalance.title')).toBeTruthy();
      expect(screen.getByText('72')).toBeTruthy();
      expect(screen.getByText('trainingBalance.bands.solid')).toBeTruthy();
      expect(screen.getByText('trainingBalance.sessions:{"count":9}')).toBeTruthy();
      expect(screen.getByText('trainingBalance.parts.spread')).toBeTruthy();
      expect(screen.getByText('trainingBalance.parts.sets')).toBeTruthy();
      expect(screen.getByText('trainingBalance.parts.lifts')).toBeTruthy();
      expect(screen.getByText('trainingBalance.parts.activity')).toBeTruthy();
      expect(screen.getByText('trainingBalance.bonusPoints:{"points":"5"}')).toBeTruthy();
    });

    it('shows the lifts as not known yet when lifts are unknown', () => {
      setSummary(
        makeScored({
          parts: makeParts({ id: 'lifts', maxPoints: 30, known: false, earnedPoints: null }),
        })
      );

      render(<TrainingBalanceCard />);

      expect(screen.getByText('trainingBalance.notKnownYet')).toBeTruthy();
      expect(screen.queryByText(/trainingBalance\.liftsDetail/)).toBeNull();
    });

    it('omits the activity row when activity is null', () => {
      setSummary(makeScored({ activity: null, bonusPoints: 0 }));

      render(<TrainingBalanceCard />);

      expect(screen.queryByText('trainingBalance.parts.activity')).toBeNull();
      expect(screen.queryByText(/trainingBalance\.bonusPoints/)).toBeNull();
    });

    it('shows the suggestion callout for a missing muscle group', () => {
      setSummary(makeScored({ suggestion: { kind: 'missing', group: 'chest' } }));

      render(<TrainingBalanceCard />);

      expect(screen.getByText('trainingBalance.suggestionTitle')).toBeTruthy();
      expect(
        screen.getByText(
          `trainingBalance.suggestions.missing:${JSON.stringify({
            muscle: 'muscleLoad.muscles.chest',
            target: '6',
          })}`
        )
      ).toBeTruthy();
    });

    it("names the person's own weekly set mark in a sets suggestion", () => {
      const { advanced } = trainingRules.trainingBalance.sets.fullWeeklySets;
      setSummary(
        makeScored({ weeklySetsTarget: advanced, suggestion: { kind: 'sets', group: 'chest' } })
      );

      render(<TrainingBalanceCard />);

      expect(
        screen.getByText(
          `trainingBalance.suggestions.sets:${JSON.stringify({
            muscle: 'muscleLoad.muscles.chest',
            target: String(advanced),
          })}`
        )
      ).toBeTruthy();
    });

    it('shows no suggestion callout when suggestion is null', () => {
      setSummary(makeScored({ suggestion: null }));

      render(<TrainingBalanceCard />);

      expect(screen.queryByText('trainingBalance.suggestionTitle')).toBeNull();
    });

    it('lists the well covered muscle groups', () => {
      setSummary(makeScored({ groups: makeGroups(['back', 'quads']) }));

      render(<TrainingBalanceCard />);

      expect(
        screen.getByText(
          'trainingBalance.covered:{"muscles":"muscleLoad.muscles.upperBack, muscleLoad.muscles.quadriceps"}'
        )
      ).toBeTruthy();
    });

    it('says all muscle groups are covered when every group is well covered', () => {
      setSummary(makeScored({ groups: makeGroups([...TRAINING_BALANCE_GROUPS]) }));

      render(<TrainingBalanceCard />);

      expect(screen.getByText('trainingBalance.coveredAll')).toBeTruthy();
    });

    it('shows no covered line when no group is well covered', () => {
      setSummary(makeScored({ groups: makeGroups([]) }));

      render(<TrainingBalanceCard />);

      expect(screen.queryByText(/trainingBalance\.covered/)).toBeNull();
      expect(screen.queryByText('trainingBalance.coveredAll')).toBeNull();
    });

    it('has a details button', () => {
      setSummary(makeScored());

      render(<TrainingBalanceCard />);

      expect(screen.getByTestId('training-balance-details-button')).toBeTruthy();
    });
  });

  describe('building', () => {
    const building: TrainingBalanceSummary = {
      status: 'building',
      sessions: 2,
      trainedWeeks: 1,
      weeklySetsTarget: 4,
      groups: makeGroups().map((entry) => ({
        ...entry,
        totalSets: entry.group === 'chest' || entry.group === 'biceps' ? 4 : 0,
      })),
      activity: null,
    };

    it('shows the title, both progress rows and the trained-so-far list', () => {
      setSummary(building);

      render(<TrainingBalanceCard />);

      expect(screen.getByText('trainingBalance.title')).toBeTruthy();
      expect(screen.getByText('trainingBalance.building.sessions')).toBeTruthy();
      expect(screen.getByText('trainingBalance.building.weeks')).toBeTruthy();
      const { minSessions, minTrainedWeeks } = trainingRules.trainingBalance;
      expect(
        screen.getByText(
          `trainingBalance.pointsPair:${JSON.stringify({
            earned: String(Math.min(2, minSessions)),
            max: String(minSessions),
          })}`
        )
      ).toBeTruthy();
      expect(
        screen.getByText(
          `trainingBalance.pointsPair:${JSON.stringify({
            earned: String(Math.min(1, minTrainedWeeks)),
            max: String(minTrainedWeeks),
          })}`
        )
      ).toBeTruthy();
      expect(
        screen.getByText(
          'trainingBalance.building.trained:{"muscles":"muscleLoad.muscles.chest, muscleLoad.muscles.biceps"}'
        )
      ).toBeTruthy();
    });

    it('has a details button', () => {
      setSummary(building);

      render(<TrainingBalanceCard />);

      expect(screen.getByTestId('training-balance-details-button')).toBeTruthy();
    });
  });

  describe('activity', () => {
    const activity: TrainingBalanceSummary = {
      status: 'activity',
      activity: makeActivity({ distanceM: 5000 }),
    };

    it('shows three stats including distance', () => {
      setSummary(activity);

      render(<TrainingBalanceCard />);

      const strip = screen.getByTestId('stat-strip');
      expect(within(strip).getByTestId('activity-minutes')).toBeTruthy();
      expect(within(strip).getByTestId('activity-days')).toBeTruthy();
      expect(within(strip).getByTestId('activity-distance')).toBeTruthy();
      expect(strip.querySelectorAll('span').length).toBe(3);
    });

    it('shows two stats when there is no distance', () => {
      setSummary({ status: 'activity', activity: makeActivity({ distanceM: 0 }) });

      render(<TrainingBalanceCard />);

      const strip = screen.getByTestId('stat-strip');
      expect(strip.querySelectorAll('span').length).toBe(2);
      expect(within(strip).queryByTestId('activity-distance')).toBeNull();
    });

    it('shows the guideline and the activity subtitle', () => {
      setSummary(activity);

      render(<TrainingBalanceCard />);

      expect(
        screen.getByText(
          `trainingBalance.activity.guideline:${JSON.stringify({
            minutes: String(trainingRules.trainingBalance.activity.weeklyMinutes),
          })}`
        )
      ).toBeTruthy();
      expect(screen.getByText('trainingBalance.activity.title')).toBeTruthy();
    });

    it('has no details button and no score', () => {
      setSummary(activity);

      render(<TrainingBalanceCard />);

      expect(screen.queryByTestId('training-balance-details-button')).toBeNull();
      expect(screen.queryByText('trainingBalance.outOf100:{"max":"100"}')).toBeNull();
      expect(screen.queryByText('trainingBalance.title')).toBeNull();
    });
  });

  describe('easing', () => {
    it('shows the easing copy with no score and no details button', () => {
      setSummary({ status: 'easing' });

      render(<TrainingBalanceCard />);

      expect(screen.getByText('trainingBalance.title')).toBeTruthy();
      expect(screen.getByText('trainingBalance.easing.title')).toBeTruthy();
      expect(screen.getByText('trainingBalance.easing.body')).toBeTruthy();
      expect(screen.queryByTestId('training-balance-details-button')).toBeNull();
      expect(screen.queryByText('trainingBalance.outOf100:{"max":"100"}')).toBeNull();
      expect(screen.queryByText('trainingBalance.parts.spread')).toBeNull();
    });
  });

  describe('plated skin', () => {
    beforeEach(() => {
      mockUseTheme.mockReturnValue(platedTheme);
    });

    it('renders a scored summary inside the plated card', () => {
      setSummary(makeScored({ suggestion: { kind: 'lifts' } }));

      render(<TrainingBalanceCard />);

      const card = screen.getByTestId('plated-band-card');
      expect(card.getAttribute('data-title')).toBe('trainingBalance.title');
      expect(within(card).getByText('72')).toBeTruthy();
      expect(within(card).getByText('trainingBalance.bands.solid')).toBeTruthy();
      expect(within(card).getByText('trainingBalance.suggestions.lifts')).toBeTruthy();
      expect(screen.getByTestId('training-balance-details-button')).toBeTruthy();
      expect(screen.queryByTestId('generic-card')).toBeNull();
    });

    it('renders the easing summary inside the plated card without a score', () => {
      setSummary({ status: 'easing' });

      render(<TrainingBalanceCard />);

      const card = screen.getByTestId('plated-band-card');
      expect(within(card).getByText('trainingBalance.easing.title')).toBeTruthy();
      expect(within(card).getByText('trainingBalance.easing.body')).toBeTruthy();
      expect(screen.queryByTestId('training-balance-details-button')).toBeNull();
    });
  });

  describe('details modal', () => {
    function openDetails(summary: TrainingBalanceSummary) {
      setSummary(summary);
      render(<TrainingBalanceCard />);
      fireEvent.click(screen.getByTestId('training-balance-details-button'));

      return within(screen.getByTestId('training-balance-detail-modal'));
    }

    it.each([
      [true, 'trainingBalance.liftsDetailCut', 'trainingBalance.liftsDetail'],
      [false, 'trainingBalance.liftsDetail', 'trainingBalance.liftsDetailCut'],
    ])('describes the lifts with easedForCut %s', (easedForCut, shown, absent) => {
      const modal = openDetails(makeScored({ parts: makeParts({ ...knownLifts, easedForCut }) }));

      expect(
        modal.getByText(`${shown}:${JSON.stringify({ holding: '3', compared: '4' })}`)
      ).toBeTruthy();
      expect(modal.queryByText((text) => text.startsWith(`${absent}:`))).toBeNull();
    });

    it.each([
      ['flat', THEMES['kinetic-depth']],
      ['plated', platedTheme],
    ])('lists each part once in the %s details', (_skin, theme) => {
      mockUseTheme.mockReturnValue(theme);
      const modal = openDetails(makeScored());

      for (const part of ['spread', 'sets', 'lifts']) {
        expect(modal.getByText(`trainingBalance.parts.${part}`)).toBeTruthy();
      }
    });

    it("explains the person's own set mark and the marks for every experience level", () => {
      const rules = trainingRules.trainingBalance;
      const { beginner, intermediate, advanced } = rules.sets.fullWeeklySets;
      const modal = openDetails(makeScored({ weeklySetsTarget: advanced }));

      expect(
        modal.getByText(
          `trainingBalance.detail.howItWorks:${JSON.stringify({
            spreadPoints: String(rules.spread.points),
            setsPoints: String(rules.sets.points),
            setTarget: String(advanced),
            liftsPoints: String(rules.lifts.points),
            bonusPoints: String(rules.activity.bonusPoints),
          })}`
        )
      ).toBeTruthy();
      expect(
        modal.getByText(
          `trainingBalance.detail.howItWorksProfile:${JSON.stringify({
            beginner: String(beginner),
            intermediate: String(intermediate),
            advanced: String(advanced),
            dip: String(Math.round((1 - rules.lifts.fullRatio) * 100)),
            cutDip: String(
              Math.round((1 - rules.lifts.fullRatio + rules.lifts.cutAllowance) * 100)
            ),
          })}`
        )
      ).toBeTruthy();
    });

    it('opens the modal with a chip per muscle group and excluded groups unchecked', () => {
      setSummary(makeScored(), ['back', 'calves']);

      render(<TrainingBalanceCard />);

      expect(screen.queryByTestId('training-balance-detail-modal')).toBeNull();

      fireEvent.click(screen.getByTestId('training-balance-details-button'));

      expect(screen.getByTestId('training-balance-detail-modal')).toBeTruthy();
      for (const group of TRAINING_BALANCE_GROUPS) {
        expect(screen.getByTestId(`training-balance-muscle-${group}`)).toBeTruthy();
      }
      expect(screen.getByTestId('training-balance-muscle-back').getAttribute('aria-checked')).toBe(
        'false'
      );
      expect(
        screen.getByTestId('training-balance-muscle-calves').getAttribute('aria-checked')
      ).toBe('false');
      expect(screen.getByTestId('training-balance-muscle-chest').getAttribute('aria-checked')).toBe(
        'true'
      );
    });

    it('updates the excluded groups when a chip is pressed', () => {
      setSummary(makeScored(), ['back']);

      render(<TrainingBalanceCard />);
      fireEvent.click(screen.getByTestId('training-balance-details-button'));
      fireEvent.click(screen.getByTestId('training-balance-muscle-chest'));

      expect(mockUpdate).toHaveBeenCalledTimes(1);
      const [setting, updater] = mockUpdate.mock.calls[0];
      expect(setting).toBe(SETTINGS.trainingBalanceExcludedGroups);
      expect(updater(['back'])).toEqual(toggleExcludedGroup(['back'], 'chest'));
      expect(updater(['back'])).toEqual(['back', 'chest']);
    });

    it('removes a group from the excluded list when an excluded chip is pressed', () => {
      setSummary(makeScored(), ['back']);

      render(<TrainingBalanceCard />);
      fireEvent.click(screen.getByTestId('training-balance-details-button'));
      fireEvent.click(screen.getByTestId('training-balance-muscle-back'));

      const [, updater] = mockUpdate.mock.calls[0];
      expect(updater(['back', 'chest'])).toEqual(['chest']);
    });

    it('disables the still-counted chips once the excluded limit is reached', () => {
      const excluded = TRAINING_BALANCE_GROUPS.slice(0, MAX_EXCLUDED_GROUPS);
      expect(excluded.length).toBe(7);
      setSummary(makeScored(), excluded);

      render(<TrainingBalanceCard />);
      fireEvent.click(screen.getByTestId('training-balance-details-button'));

      for (const group of excluded) {
        const chip = screen.getByTestId(`training-balance-muscle-${group}`);
        expect(chip.hasAttribute('disabled')).toBe(false);
      }
      for (const group of TRAINING_BALANCE_GROUPS.slice(MAX_EXCLUDED_GROUPS)) {
        const chip = screen.getByTestId(`training-balance-muscle-${group}`);
        expect(chip.hasAttribute('disabled')).toBe(true);
      }
    });
  });
});
