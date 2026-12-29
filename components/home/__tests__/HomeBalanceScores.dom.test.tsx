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
  View: ({ children, testID }: { children: ReactNode; testID?: string }) => (
    <div data-testid={testID}>{children}</div>
  ),
  Text: ({ children }: { children: ReactNode }) => <span>{children}</span>,
  Pressable: ({
    children,
    onPress,
    testID,
  }: {
    children: ReactNode;
    onPress: () => void;
    testID?: string;
  }) => (
    <button type="button" onClick={onPress} data-testid={testID}>
      {children}
    </button>
  ),
}));

jest.mock('lucide-react-native', () => ({
  ChevronRight: () => null,
  Dumbbell: () => null,
  Utensils: () => null,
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

jest.mock('platework/src/hooks/useIsCramped', () => ({ useIsCramped: () => false }));
jest.mock('platework/src/hooks/useDisplayFont', () => ({ useDisplayFont: () => undefined }));
jest.mock('platework/src/hooks/usePlatedSkin', () => ({
  usePlatedSkin: () => ({
    outline: { regular: 2 },
    tones: {
      primary: { fill: '#111111', ink: '#ffffff' },
      cyan: { fill: '#222222', ink: '#000000' },
      dark: { outline: '#000000' },
    },
  }),
}));
jest.mock('platework/src/components/IconBadge', () => ({ IconBadge: () => null }));
jest.mock('platework/src/components/GenericCard', () => ({
  GenericCard: ({ children }: { children: ReactNode }) => (
    <div data-testid="flat-card">{children}</div>
  ),
}));
jest.mock('platework/src/skin/PlatedList', () => ({
  PlatedList: ({ children }: { children: ReactNode }) => (
    <div data-testid="plated-card">{children}</div>
  ),
}));

jest.mock('@/components/progress/balance/PlatedBalanceScoreRow', () => ({
  PlatedBalanceScoreRow: ({ score, bandLabel }: { score: number; bandLabel: string }) => (
    <div>
      <span>{score}</span>
      <span>{bandLabel}</span>
    </div>
  ),
}));
jest.mock('@/components/progress/balance/PlatedBalanceAdviceRow', () => ({
  PlatedBalanceAdviceRow: ({ title, text }: { title: string; text: string }) => (
    <div>
      <span>{title}</span>
      <span>{text}</span>
    </div>
  ),
}));
jest.mock('@/components/progress/DietBalanceShared', () => ({
  useDietShortfallCopy: () => ({ title: 'shortfall-title', progress: 'shortfall-progress' }),
}));
jest.mock('@/components/progress/TrainingBalanceShared', () => ({
  useSuggestionText: () => 'suggestion-text',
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
  suggestion: { kind: 'sets', group: 'calves' },
  weeklySetsTarget: 10,
};

const SCORED_DIET = {
  current: { status: 'scored', score: 71, band: 'moderate', topOpportunity: 'fiber' },
};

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
  ['flat', false, 'flat-card'],
  ['plated', true, 'plated-card'],
] as const)('HomeBalanceScores in the %s skin', (_skin, isPlated, cardTestId) => {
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

  it('shows each score with its band and its one thing to try', () => {
    render(<HomeBalanceScores />);

    expect(screen.getByTestId(cardTestId)).toBeTruthy();

    for (const text of [
      '82',
      'trainingBalance.bands.solid',
      'suggestion-text',
      '71',
      'dietBalance.bands.moderate',
      'dietBalance.opportunities.fiber',
    ]) {
      expect(screen.getByText(text)).toBeTruthy();
    }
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
    ['the focus leaves food out', { trackingFocus: 'workout' }, false],
    ['intake is hidden', {}, true],
  ] as const)('leaves the diet score out when %s', (_why, settings, hidesIntake) => {
    givenSettings(settings);
    mockUseHidesIntake.mockReturnValue(hidesIntake);
    render(<HomeBalanceScores />);

    expect(screen.getByText('82')).toBeTruthy();
    expect(screen.queryByText('71')).toBeNull();
  });

  it.each([
    [{ status: 'easing' }, 'trainingBalance.easing.title'],
    [{ status: 'building' }, 'trainingBalance.building.title'],
    [{ status: 'activity', activity: { weeklyMinutes: 90 } }, 'trainingBalance.activity.title'],
  ])('gives a short state and no number for %j', (summary, headline) => {
    givenSettings({ homeBalanceScores: 'training' });
    givenTraining(summary);
    render(<HomeBalanceScores />);

    expect(screen.getByText(headline)).toBeTruthy();
    expect(screen.queryByText('0')).toBeNull();
  });

  it('gives a short state for a diet score that is not ready', () => {
    givenSettings({ homeBalanceScores: 'diet' });
    givenDiet({ current: { status: 'insufficient_days', score: null } });
    render(<HomeBalanceScores />);

    expect(screen.getByText('shortfall-title')).toBeTruthy();
    expect(screen.getByText('shortfall-progress')).toBeTruthy();
    expect(screen.queryByText('0')).toBeNull();
  });

  it('draws no empty card when training has nothing to show', () => {
    givenSettings({ homeBalanceScores: 'training' });
    givenTraining({ status: 'hidden' });
    const { container } = render(<HomeBalanceScores />);

    expect(container.textContent).toBe('');
    expect(screen.queryByTestId(cardTestId)).toBeNull();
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
