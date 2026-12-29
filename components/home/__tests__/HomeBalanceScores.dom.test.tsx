/**
 * @jest-environment jsdom
 */

import { fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';

import { HomeBalanceScores } from '@/components/home/HomeBalanceScores';
import type { AppLockScope } from '@/constants/settings';
import { useDietQuality } from '@/hooks/useDietQuality';
import { useHidesIntake } from '@/hooks/useHidesIntake';
import { useSettings } from '@/hooks/useSettings';
import { useTheme } from '@/hooks/useTheme';
import { useTrainingBalance } from '@/hooks/useTrainingBalance';
import { resolveTheme } from '@/theme';

let mockLockedScopes = new Set<AppLockScope>();

jest.mock('@/lang/lang', () => ({
  __esModule: true,
  DEFAULT_LANG: 'en-US',
  default: { language: 'en-US' },
}));

jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

jest.mock('react-native', () => ({
  Appearance: {
    getColorScheme: () => 'light',
    addChangeListener: () => ({ remove: jest.fn() }),
  },
  Platform: { OS: 'ios', select: (options: Record<string, unknown>) => options.ios },
  View: ({
    children,
    testID,
    accessibilityLabel,
  }: {
    children: ReactNode;
    testID?: string;
    accessibilityLabel?: string;
  }) => (
    <div data-testid={testID} aria-label={accessibilityLabel}>
      {children}
    </div>
  ),
  Text: ({ children }: { children: ReactNode }) => <span>{children}</span>,
  Pressable: ({
    children,
    onPress,
    testID,
    accessibilityLabel,
  }: {
    children: ReactNode;
    onPress: () => void;
    testID?: string;
    accessibilityLabel?: string;
  }) => (
    <button type="button" onClick={onPress} data-testid={testID} aria-label={accessibilityLabel}>
      {children}
    </button>
  ),
}));

jest.mock('@/context/AppLockContext', () => ({
  useAppLock: () => ({ isLocked: (scope: AppLockScope) => mockLockedScopes.has(scope) }),
}));

jest.mock('@/hooks/useSettings', () => ({ useSettings: jest.fn() }));
jest.mock('@/hooks/useHidesIntake', () => ({ useHidesIntake: jest.fn() }));
jest.mock('@/hooks/useTheme', () => ({ useTheme: jest.fn() }));
jest.mock('@/hooks/useDietQuality', () => ({ useDietQuality: jest.fn() }));
jest.mock('@/hooks/useTrainingBalance', () => ({ useTrainingBalance: jest.fn() }));
jest.mock('@/hooks/useFormatAppNumber', () => ({
  useFormatAppNumber: () => ({ formatInteger: (value: number) => String(value) }),
}));

jest.mock('platework/src/hooks/useDisplayFont', () => ({ useDisplayFont: () => undefined }));
jest.mock('platework/src/components/GenericCard', () => ({
  GenericCard: ({ children }: { children: ReactNode }) => <div data-testid="card">{children}</div>,
}));
jest.mock('platework/src/skin/FlexRules', () => ({
  FlexRules: ({ children }: { children: ReactNode }) => children,
}));
jest.mock('platework/src/skin/SkinSurface', () => ({
  SkinSurface: ({ children, tone }: { children: ReactNode; tone: string }) => (
    <div data-testid={`sticker-${tone}`}>{children}</div>
  ),
}));

jest.mock('@/components/progress/DietBalanceDetailModal', () => ({
  DietBalanceDetailModal: ({ visible }: { visible: boolean }) =>
    visible ? <div data-testid="diet-modal" /> : null,
}));
jest.mock('@/components/progress/TrainingBalanceDetailModal', () => ({
  TrainingBalanceDetailModal: ({ visible }: { visible: boolean }) =>
    visible ? <div data-testid="training-modal" /> : null,
}));

const mockUseSettings = useSettings as jest.Mock;
const mockUseHidesIntake = useHidesIntake as jest.Mock;
const mockUseTheme = useTheme as jest.Mock;
const mockUseDietQuality = useDietQuality as jest.Mock;
const mockUseTrainingBalance = useTrainingBalance as jest.Mock;

const SETTINGS_ON = {
  homeBalanceScores: 'both',
  showTrainingBalance: true,
  showDietBalance: true,
  trackingFocus: 'both',
};

const SCORED_TRAINING = {
  status: 'scored',
  score: 82,
  band: 'solid',
};

const SCORED_DIET = {
  current: { status: 'scored', score: 71, band: 'moderate', loggedDayCount: 5 },
};

const UNSCORED_DIET = (loggedDayCount: number) => ({
  current: { status: 'insufficient_days', score: null, loggedDayCount },
});

function givenSettings(overrides: Partial<typeof SETTINGS_ON> = {}) {
  mockUseSettings.mockReturnValue({ ...SETTINGS_ON, ...overrides });
}

function givenTraining(summary: unknown) {
  mockUseTrainingBalance.mockImplementation(({ enabled }: { enabled: boolean }) => ({
    summary: enabled ? summary : null,
    excludedGroups: [],
    isLoading: false,
  }));
}

function givenDiet(comparison: unknown) {
  mockUseDietQuality.mockImplementation(({ enabled }: { enabled: boolean }) => ({
    comparison: enabled ? comparison : null,
    isLoading: false,
  }));
}

describe.each([
  ['flat', false],
  ['plated', true],
] as const)('HomeBalanceScores in the %s skin', (_skin, isPlated) => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockLockedScopes = new Set();
    mockUseTheme.mockReturnValue(resolveTheme('kinetic-depth', { isPlated }));
    mockUseHidesIntake.mockReturnValue(false);
    givenSettings();
    givenTraining(SCORED_TRAINING);
    givenDiet(SCORED_DIET);
  });

  it('draws nothing and reads nothing while the setting is off', () => {
    givenSettings({ homeBalanceScores: 'none' });
    const { container } = render(<HomeBalanceScores />);

    expect(container.textContent).toBe('');
    expect(mockUseTrainingBalance).not.toHaveBeenCalled();
    expect(mockUseDietQuality).not.toHaveBeenCalled();
  });

  it('shows each score as a sticker number on a single card', () => {
    render(<HomeBalanceScores />);

    expect(screen.getAllByTestId('card')).toHaveLength(1);
    expect(screen.getAllByTestId('sticker-primary').map((node) => node.textContent)).toEqual([
      '82',
      '71',
    ]);
    expect(screen.getByText('widgets.balance.training')).toBeTruthy();
    expect(screen.getByText('widgets.balance.diet')).toBeTruthy();
  });

  it('names each score by its full title, number and band', () => {
    render(<HomeBalanceScores />);

    expect(screen.getByTestId('home-diet-balance-score').getAttribute('aria-label')).toBe(
      'dietBalance.title: 71 dietBalance.outOf100, dietBalance.bands.moderate'
    );
  });

  it.each([
    ['training', 'trainingBalance.bands.solid'],
    ['diet', 'dietBalance.bands.moderate'],
  ])('spells out the band when only the %s score shows', (source, band) => {
    givenSettings({ homeBalanceScores: source });
    render(<HomeBalanceScores />);

    expect(screen.getByText(band)).toBeTruthy();
  });

  it('keeps the bands to the accessibility labels when both scores show', () => {
    render(<HomeBalanceScores />);

    expect(screen.queryByText('trainingBalance.bands.solid')).toBeNull();
    expect(screen.queryByText('dietBalance.bands.moderate')).toBeNull();
    expect(screen.getByTestId('home-training-balance-score').getAttribute('aria-label')).toContain(
      'trainingBalance.bands.solid'
    );
    expect(screen.getByTestId('home-diet-balance-score').getAttribute('aria-label')).toContain(
      'dietBalance.bands.moderate'
    );
  });

  it('says the note of a lone unscored tile only once', () => {
    givenSettings({ homeBalanceScores: 'diet' });
    givenDiet(UNSCORED_DIET(2));
    render(<HomeBalanceScores />);

    expect(screen.getAllByText('widgets.balance.moreDays')).toHaveLength(1);
  });

  it('reads only the score the setting asks for', () => {
    givenSettings({ homeBalanceScores: 'diet' });
    render(<HomeBalanceScores />);

    expect(screen.queryByText('82')).toBeNull();
    expect(screen.getByText('71')).toBeTruthy();
    expect(mockUseTrainingBalance).toHaveBeenCalledWith({ enabled: false });
  });

  it.each([
    ['workout', '71', '82'],
    ['nutrition', '82', '71'],
  ] as const)('with %s locked keeps %s and reads nothing for %s', (scope, shown, hidden) => {
    mockLockedScopes = new Set([scope]);
    render(<HomeBalanceScores />);

    expect(screen.getByText(shown)).toBeTruthy();
    expect(screen.queryByText(hidden)).toBeNull();
    const lockedHook = scope === 'workout' ? mockUseTrainingBalance : mockUseDietQuality;
    expect(lockedHook).toHaveBeenCalledWith({ enabled: false });
  });

  it('reads nothing at all with Progress locked', () => {
    mockLockedScopes = new Set(['progress']);
    const { container } = render(<HomeBalanceScores />);

    expect(container.textContent).toBe('');
    expect(mockUseTrainingBalance).not.toHaveBeenCalled();
    expect(mockUseDietQuality).not.toHaveBeenCalled();
  });

  it.each([
    ['its Progress card is off', { showDietBalance: false }, false],
    ['intake is hidden', {}, true],
  ] as const)('leaves the diet score out when %s', (_why, settings, hidesIntake) => {
    givenSettings(settings);
    mockUseHidesIntake.mockReturnValue(hidesIntake);
    render(<HomeBalanceScores />);

    expect(screen.getByText('82')).toBeTruthy();
    expect(screen.queryByText('71')).toBeNull();
  });

  it('leaves the diet score out under the workout focus with no logged food', () => {
    givenSettings({ trackingFocus: 'workout' });
    givenDiet(UNSCORED_DIET(0));
    render(<HomeBalanceScores />);

    expect(screen.getByText('82')).toBeTruthy();
    expect(screen.queryByText('widgets.balance.moreDays')).toBeNull();
    expect(screen.queryByTestId('home-diet-balance-score')).toBeNull();
  });

  it('shows the diet score under the workout focus once food is logged', () => {
    givenSettings({ trackingFocus: 'workout' });
    givenDiet(SCORED_DIET);
    render(<HomeBalanceScores />);

    expect(screen.getByText('82')).toBeTruthy();
    expect(screen.getByText('71')).toBeTruthy();
  });

  it('shows the diet score under the workout focus when it is not yet scored but logged', () => {
    givenSettings({ trackingFocus: 'workout' });
    givenDiet(UNSCORED_DIET(2));
    render(<HomeBalanceScores />);

    expect(screen.getByText('82')).toBeTruthy();
    expect(screen.getByTestId('home-diet-balance-score')).toBeTruthy();
    expect(screen.getByText('widgets.balance.moreDays')).toBeTruthy();
  });

  it.each([
    ['hidden', { status: 'hidden' }],
    ['easing', { status: 'easing' }],
  ])(
    'shows only the diet score under the nutrition focus with training %s',
    (_status, training) => {
      givenSettings({ trackingFocus: 'nutrition' });
      givenTraining(training);
      render(<HomeBalanceScores />);

      expect(screen.getByText('71')).toBeTruthy();
      expect(screen.queryByTestId('home-training-balance-score')).toBeNull();
      expect(screen.queryByText('widgets.balance.easingBack')).toBeNull();
    }
  );

  it('shows both scores under the nutrition focus with scored training', () => {
    givenSettings({ trackingFocus: 'nutrition' });
    render(<HomeBalanceScores />);

    expect(screen.getByText('82')).toBeTruthy();
    expect(screen.getByText('71')).toBeTruthy();
  });

  it('keeps the diet note under both focus even with no logged food', () => {
    givenDiet(UNSCORED_DIET(0));
    render(<HomeBalanceScores />);

    expect(screen.getByText('widgets.balance.moreDays')).toBeTruthy();
    expect(screen.getByText('82')).toBeTruthy();
  });

  it.each([
    [{ status: 'easing' }, 'widgets.balance.easingBack'],
    [{ status: 'building' }, 'widgets.balance.takingShape'],
    [{ status: 'activity' }, 'widgets.balance.cardioOnly'],
  ])('gives a short state and no number for %j', (summary, label) => {
    givenSettings({ homeBalanceScores: 'training' });
    givenTraining(summary);
    render(<HomeBalanceScores />);

    expect(screen.getByTestId('sticker-dark').textContent).toBe(label);
    expect(screen.queryByTestId('sticker-primary')).toBeNull();
  });

  it.each([
    ['insufficient_days', 'widgets.balance.moreDays'],
    ['insufficient_coverage', 'widgets.balance.missingData'],
  ])('gives a short state for a diet score with %s', (status, label) => {
    givenSettings({ homeBalanceScores: 'diet' });
    givenDiet({ current: { status, score: null } });
    render(<HomeBalanceScores />);

    expect(screen.getByTestId('sticker-dark').textContent).toBe(label);
    expect(screen.queryByTestId('sticker-primary')).toBeNull();
  });

  it('draws no empty card when training has nothing to show', () => {
    givenSettings({ homeBalanceScores: 'training' });
    givenTraining({ status: 'hidden' });
    const { container } = render(<HomeBalanceScores />);

    expect(container.textContent).toBe('');
    expect(screen.queryByTestId('card')).toBeNull();
  });

  it('opens the existing detail view of the score that was tapped', () => {
    render(<HomeBalanceScores />);

    fireEvent.click(screen.getByTestId('home-diet-balance-score'));
    expect(screen.getByTestId('diet-modal')).toBeTruthy();
    expect(screen.queryByTestId('training-modal')).toBeNull();

    fireEvent.click(screen.getByTestId('home-training-balance-score'));
    expect(screen.getByTestId('training-modal')).toBeTruthy();
  });
});
