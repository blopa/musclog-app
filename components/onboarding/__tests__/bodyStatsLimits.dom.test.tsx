import { act, fireEvent, render, screen } from '@testing-library/react';

import PersonalizedBodyStatsScreen from '@/app/app/onboarding/personalized-body-stats';
import QuickBodyStatsScreen from '@/app/app/onboarding/quick-body-stats';

const mockSaveQuickBodyProfile = jest.fn(async () => null);
const mockCommitProfile = jest.fn(async (_answers: Record<string, unknown>) => undefined);

jest.mock('@/hooks/useTheme', () => ({ useTheme: () => require('@/theme').darkTheme }));
jest.mock('@/hooks/useSettings', () => ({
  useSettings: () => ({ units: 'metric', trackingFocus: 'both' }),
}));
jest.mock('platework/src/hooks/useDisplayFont', () => ({ useDisplayFont: () => ({}) }));
jest.mock('@/hooks/useDateFnsLocale', () => ({
  useDateFnsLocale: () => require('date-fns/locale').enUS,
}));
jest.mock('@/hooks/useSyncTracking', () => ({
  useSyncTracking: () => ({ enableSync: jest.fn(async () => undefined) }),
}));
jest.mock('react-i18next', () => ({
  initReactI18next: { type: '3rdParty', init: () => undefined },
  useTranslation: () => ({
    t: (key: string) => key,
    i18n: { language: 'en-US', resolvedLanguage: 'en-US' },
  }),
}));
jest.mock('expo-router', () => ({
  useRouter: () => ({ navigate: jest.fn() }),
  useLocalSearchParams: () => ({}),
}));
jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
jest.mock('react-native-keyboard-controller', () => ({
  KeyboardAwareScrollView: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
jest.mock('@/components/ScreenLayout', () => ({
  ScreenLayout: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
jest.mock('platework/src/components/PinnedFooter', () => ({
  PinnedFooter: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
jest.mock('@/components/QuickSetupProgressBar', () => ({ QuickSetupProgressBar: () => null }));
jest.mock('platework/src/components/Button', () => ({
  Button: ({
    label,
    onPress,
    disabled,
  }: {
    label: string;
    onPress: () => void;
    disabled?: boolean;
  }) => (
    <button disabled={disabled} onClick={onPress}>
      {label}
    </button>
  ),
}));
jest.mock('platework/src/components/TextButton', () => ({
  TextButton: ({ label, onPress }: { label: string; onPress: () => void }) => (
    <button onClick={onPress}>{label}</button>
  ),
}));
jest.mock('platework/src/components/Chip', () => ({ Chip: () => null }));
jest.mock('platework/src/components/TextInput', () => ({
  TextInput: ({
    label,
    value,
    onChangeText,
    onBlur,
    error,
  }: {
    label: string;
    value: string;
    onChangeText: (text: string) => void;
    onBlur?: () => void;
    error?: string | null;
  }) => (
    <>
      <input
        aria-label={label}
        value={value}
        onChange={(event) => onChangeText(event.target.value)}
        onBlur={onBlur}
      />
      {error ? <span>{error}</span> : null}
    </>
  ),
}));
jest.mock('platework/src/components/StepperInlineInput', () => ({
  StepperInlineInput: () => null,
}));
jest.mock('@/components/modals/HeightPickerInput', () => ({ HeightPickerInput: () => null }));
jest.mock('@/components/modals/HeightPickerModal', () => ({ HeightPickerModal: () => null }));
jest.mock('@/components/modals/DatePickerInput', () => ({ DatePickerInput: () => null }));
jest.mock('@/components/modals/DatePickerModal', () => ({ DatePickerModal: () => null }));

jest.mock('@/database/services/SettingsService', () => ({
  SettingsService: {
    get: require('@/database/services/__tests__/settingsGetMock').settingsGetMock({
      units: 'metric',
    }),
  },
}));
jest.mock('@/hooks/useHealthBodyMetricsPrefill', () => ({
  getHealthBodyMetricsPrefill: jest.fn(async () => ({ weight: '80', height: '180' })),
  getLocalBodyMetricsPrefill: jest.fn(async () => ({
    weight: '80',
    height: '180',
    bodyFat: null,
    health: null,
    found: true,
  })),
}));
jest.mock('@/services/healthBodyMetricsPrefill', () => ({
  isHealthProfileAvailable: jest.fn(async () => false),
  requestHealthProfileAccess: jest.fn(async () => ({ grantedAny: false })),
  fetchHealthProfile: jest.fn(async () => ({})),
}));
jest.mock('@/services/quickSetup', () => ({
  readQuickSetupData: jest.fn(async () => ({})),
  saveQuickBodyProfile: (...args: unknown[]) => mockSaveQuickBodyProfile(...args),
}));
jest.mock('@/services/onboardingAnswersApply', () => ({
  commitOnboardingProfile: (answers: Record<string, unknown>) => mockCommitProfile(answers),
}));
jest.mock('@/utils/onboardingService', () => ({ setCurrentOnboardingStep: jest.fn() }));
jest.mock('@/utils/onboardingDraft', () => ({
  pickBodyStats: (answers: object) => answers,
  readBodyStatsDraft: jest.fn(async () => ({})),
  readPersonalizedSetup: jest.fn(async () => ({})),
  writeBodyStatsDraft: jest.fn(async () => undefined),
}));

const WEIGHT = 'onboarding.quickBodyStats.weight';
const HEIGHT = 'onboarding.quickBodyStats.height';
const CONTINUE = 'onboarding.quickBodyStats.continue';
const RANGE = 'common.bodyRange';

const field = (label: string) => screen.getByLabelText(label) as HTMLInputElement;
const continueButton = () => screen.getByText(CONTINUE) as HTMLButtonElement;

async function renderLoaded(element: React.ReactElement) {
  await act(async () => {
    render(element);
  });
}

async function type(label: string, value: string) {
  await act(async () => {
    fireEvent.change(field(label), { target: { value } });
  });
}

async function blur(label: string) {
  await act(async () => {
    fireEvent.blur(field(label));
  });
}

async function press(label: string) {
  await act(async () => {
    fireEvent.click(screen.getByText(label));
  });
}

describe.each([
  ['quick', QuickBodyStatsScreen],
  ['personalized', PersonalizedBodyStatsScreen],
])('%s body stats: weight and height limits', (_name, Screen) => {
  beforeEach(() => jest.clearAllMocks());

  it('refuses a height out of range on Continue and saves nothing', async () => {
    await renderLoaded(<Screen />);

    await type(HEIGHT, '69');
    await press(CONTINUE);

    expect(screen.getByText(RANGE)).toBeTruthy();
    expect(mockSaveQuickBodyProfile).not.toHaveBeenCalled();
    expect(mockCommitProfile).not.toHaveBeenCalled();
  });

  it('saves weight with a decimal comma and height in range', async () => {
    await renderLoaded(<Screen />);

    await type(HEIGHT, '175');
    await type(WEIGHT, '70,5');
    await press(CONTINUE);

    expect(screen.queryByText(RANGE)).toBeNull();
    if (_name === 'quick') {
      expect(mockSaveQuickBodyProfile).toHaveBeenCalledWith(
        expect.objectContaining({
          weight: expect.objectContaining({ value: 70.5 }),
          height: expect.objectContaining({ value: 175 }),
        }),
        expect.any(Object)
      );
    } else {
      expect(mockCommitProfile).toHaveBeenCalledWith(
        expect.objectContaining({ weightKg: 70.5, heightCm: 175 })
      );
    }
  });

  it('shows no error while typing, and shows it once the field is left', async () => {
    await renderLoaded(<Screen />);

    await type(HEIGHT, '69');
    expect(screen.queryByText(RANGE)).toBeNull();

    await blur(HEIGHT);
    expect(screen.getByText(RANGE)).toBeTruthy();
  });

  it('disables Continue while a field is empty', async () => {
    await renderLoaded(<Screen />);

    expect(continueButton().disabled).toBe(false);

    await type(HEIGHT, '');

    expect(continueButton().disabled).toBe(true);
  });
});
