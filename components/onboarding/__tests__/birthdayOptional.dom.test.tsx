import { act, fireEvent, render, screen } from '@testing-library/react';

import PersonalizedBodyStatsScreen from '@/app/app/onboarding/personalized-body-stats';
import { ReviewFieldEditor } from '@/components/aiOnboarding/ReviewFieldEditor';

const mockCommitProfile = jest.fn(async (_answers: Record<string, unknown>) => undefined);
const mockReadBodyStatsDraft = jest.fn(async (): Promise<{ birthDate?: string }> => ({}));

jest.mock('@/hooks/useTheme', () => ({ useTheme: () => require('@/theme').darkTheme }));
jest.mock('@/hooks/useSettings', () => ({ useSettings: () => ({}) }));
jest.mock('platework/src/hooks/useDisplayFont', () => ({ useDisplayFont: () => ({}) }));
jest.mock('@/hooks/useDateFnsLocale', () => ({
  useDateFnsLocale: () => require('date-fns/locale').enUS,
}));
jest.mock('react-i18next', () => ({
  initReactI18next: { type: '3rdParty', init: () => undefined },
  useTranslation: () => ({
    t: (key: string) => key,
    i18n: { language: 'en-US', resolvedLanguage: 'en-US' },
  }),
}));
jest.mock('expo-router', () => ({ useRouter: () => ({ navigate: jest.fn() }) }));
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
jest.mock('platework/src/components/TextInput', () => ({ TextInput: () => null }));
jest.mock('platework/src/components/StepperInlineInput', () => ({
  StepperInlineInput: () => null,
}));
jest.mock('@/components/modals/HeightPickerInput', () => ({ HeightPickerInput: () => null }));
jest.mock('@/components/modals/HeightPickerModal', () => ({ HeightPickerModal: () => null }));
jest.mock('@/components/modals/DatePickerModal', () => ({
  DatePickerModal: ({
    visible,
    selectedDate,
    onDateSelect,
  }: {
    visible: boolean;
    selectedDate: Date;
    onDateSelect: (date: Date) => void;
  }) =>
    visible ? (
      <div>
        <button onClick={() => onDateSelect(selectedDate)}>confirm untouched</button>
        <button onClick={() => onDateSelect(new Date(1995, 4, 5))}>pick adult</button>
        <button onClick={() => onDateSelect(new Date(2014, 4, 5))}>pick minor</button>
      </div>
    ) : null,
}));

jest.mock('@/database/services/SettingsService', () => ({
  SettingsService: {
    get: require('@/database/services/__tests__/settingsGetMock').settingsGetMock({
      units: 'metric',
    }),
  },
}));
jest.mock('@/hooks/useHealthBodyMetricsPrefill', () => ({
  getHealthBodyMetricsPrefill: jest.fn(async () => ({ weight: '80', height: '180' })),
}));
jest.mock('@/services/onboardingAnswersApply', () => ({
  commitOnboardingProfile: (answers: Record<string, unknown>) => mockCommitProfile(answers),
}));
jest.mock('@/utils/onboardingService', () => ({ setCurrentOnboardingStep: jest.fn() }));
jest.mock('@/utils/onboardingDraft', () => ({
  pickBodyStats: (answers: object) => answers,
  readBodyStatsDraft: () => mockReadBodyStatsDraft(),
  readPersonalizedSetup: jest.fn(async () => ({})),
  writeBodyStatsDraft: jest.fn(async () => undefined),
}));

const PLACEHOLDER = 'editPersonalInfo.dateOfBirthPlaceholder';
const UNDER_AGE = 'common.ageGate.minimumApp';
const CLEAR = 'common.clear';
const CONTINUE = 'onboarding.quickBodyStats.continue';

const continueButton = () => screen.getByText(CONTINUE) as HTMLButtonElement;

async function renderLoaded(element: React.ReactElement) {
  await act(async () => {
    render(element);
  });
}

async function press(label: string) {
  await act(async () => {
    fireEvent.click(screen.getByText(label));
  });
}

describe('personalized body stats: the birthday', () => {
  beforeEach(() => jest.clearAllMocks());

  it('starts empty, and Continue needs only weight and height', async () => {
    await renderLoaded(<PersonalizedBodyStatsScreen />);

    expect(screen.getByText(PLACEHOLDER)).toBeTruthy();
    expect(screen.queryByText(UNDER_AGE)).toBeNull();
    expect(screen.queryByText(CLEAR)).toBeNull();
    expect(continueButton().disabled).toBe(false);
  });

  it('records nothing when the calendar is confirmed untouched', async () => {
    await renderLoaded(<PersonalizedBodyStatsScreen />);

    await press(PLACEHOLDER);
    await press('confirm untouched');

    expect(screen.getByText(PLACEHOLDER)).toBeTruthy();
    expect(screen.queryByText(UNDER_AGE)).toBeNull();
    expect(continueButton().disabled).toBe(false);
  });

  it('continues once an adult birthday is chosen', async () => {
    await renderLoaded(<PersonalizedBodyStatsScreen />);

    await press(PLACEHOLDER);
    await press('pick adult');

    expect(screen.queryByText(PLACEHOLDER)).toBeNull();
    expect(continueButton().disabled).toBe(false);
  });

  it('tells a person under 16 and still lets them continue', async () => {
    await renderLoaded(<PersonalizedBodyStatsScreen />);

    await press(PLACEHOLDER);
    await press('pick minor');

    expect(screen.getByText(UNDER_AGE)).toBeTruthy();
    expect(continueButton().disabled).toBe(false);
  });

  it('removes a chosen birthday with Clear, and the placeholder comes back', async () => {
    await renderLoaded(<PersonalizedBodyStatsScreen />);

    await press(PLACEHOLDER);
    await press('pick adult');
    await press(CLEAR);

    expect(screen.getByText(PLACEHOLDER)).toBeTruthy();
    expect(screen.queryByText(CLEAR)).toBeNull();
    expect(continueButton().disabled).toBe(false);
  });
});

describe('what is saved', () => {
  beforeEach(() => jest.clearAllMocks());

  it('is the chosen birthday in the personalized setup, even under 16', async () => {
    await renderLoaded(<PersonalizedBodyStatsScreen />);

    await press(PLACEHOLDER);
    await press('pick minor');
    await press(CONTINUE);

    expect(mockCommitProfile).toHaveBeenCalledWith(
      expect.objectContaining({ birthDate: '2014-05-05' })
    );
  });

  it('has no birthDate at all in the personalized setup when none was given', async () => {
    await renderLoaded(<PersonalizedBodyStatsScreen />);

    await press(CONTINUE);

    expect(mockCommitProfile).toHaveBeenCalledTimes(1);
    expect(mockCommitProfile.mock.calls[0][0]).not.toHaveProperty('birthDate');
  });

  it('restores a birthday the person already gave', async () => {
    mockReadBodyStatsDraft.mockResolvedValueOnce({ birthDate: '1988-03-02' });

    await renderLoaded(<PersonalizedBodyStatsScreen />);

    expect(screen.queryByText(PLACEHOLDER)).toBeNull();
    expect(continueButton().disabled).toBe(false);
  });
});

describe('the birthday editor of the AI setup review', () => {
  it('shows no date until one is given, and takes none from an untouched calendar', async () => {
    const onChange = jest.fn();
    await renderLoaded(
      <ReviewFieldEditor
        field="birthDate"
        draft={{}}
        units="metric"
        onChange={onChange}
        onDone={jest.fn()}
      />
    );

    await press(PLACEHOLDER);
    await press('confirm untouched');

    expect(screen.getByText(PLACEHOLDER)).toBeTruthy();
    expect(onChange).not.toHaveBeenCalled();
  });
});
