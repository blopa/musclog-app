import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import React from 'react';

import MusclogApiScreen from '@/app/app/onboarding/musclog-api';
import { AiChoiceFixtureContext } from '@/components/onboarding/aiChoiceFixture';
import { SETTINGS } from '@/constants/settingDefinitions';
import { SettingsService } from '@/database/services/SettingsService';
import { isCloudAiBlockedForAge } from '@/services/aiAccess';
import { recordAiConsent } from '@/services/aiConsentRecord';
import { AI_ACCURACY_CONSENT_KEY } from '@/utils/aiConsent';

const mockNavigate = jest.fn();
const mockShowSnackbar = jest.fn();

jest.mock('expo-router', () => ({
  useRouter: () => ({ navigate: mockNavigate }),
  useLocalSearchParams: () => ({}),
}));

jest.mock('react-i18next', () => ({
  initReactI18next: { type: '3rdParty', init: () => undefined },
  useTranslation: () => ({ t: (key: string) => key, i18n: { language: 'en-US' } }),
}));

jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

jest.mock('@/hooks/useTheme', () => ({ useTheme: () => require('@/theme').darkTheme }));
jest.mock('platework/src/hooks/useDisplayFont', () => ({ useDisplayFont: () => ({}) }));
jest.mock('platework/src/hooks/useScrollFade', () => ({
  useScrollFade: () => ({
    scrollProps: {},
    FadeIndicator: null,
    scrollRef: { current: null },
  }),
}));
jest.mock('@/hooks/usePremium', () => ({
  usePremium: () => ({ enabled: true, useHostedAi: false, prices: { iron: '$4.99', cloud: null } }),
}));
jest.mock('@/hooks/useSettings', () => ({
  useSettings: () => ({ isAiConfigured: false }),
}));
jest.mock('@/context/SnackbarContext', () => ({
  useSnackbar: () => ({ showSnackbar: mockShowSnackbar }),
}));
jest.mock('@/database/services/SettingsService', () => ({
  SettingsService: {
    get: jest.fn(async () => ({})),
    set: jest.fn(async () => undefined),
  },
}));
jest.mock('@/services/aiAccess', () => ({
  isCloudAiBlockedForAge: jest.fn(async () => false),
}));
jest.mock('@/services/aiConsentRecord', () => ({
  recordAiConsent: jest.fn(async () => undefined),
}));
jest.mock('@/utils/feedbackHaptics', () => ({
  warningHaptic: jest.fn(),
}));
jest.mock('@/utils/webPhoneFrame', () => ({ useWebModalLayerStyle: () => ({}) }));
jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));
jest.mock('@/components/ScreenLayout', () => ({
  ScreenLayout: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
jest.mock('@/components/QuickSetupProgressBar', () => ({ QuickSetupProgressBar: () => null }));
jest.mock('@/components/ai/AiOutputNotice', () => ({ AiOutputNotice: () => null }));
jest.mock('platework/src/components/PinnedFooter', () => ({
  PinnedFooter: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
jest.mock('@/components/modals/AISettingsModal', () => ({ AISettingsModal: () => null }));
jest.mock('@/components/modals/PremiumModal', () => ({ PremiumModal: () => null }));
jest.mock('@/components/theme/Modal', () => ({
  Modal: ({ visible, children }: { visible: boolean; children: React.ReactNode }) =>
    visible ? <div>{children}</div> : null,
}));
jest.mock('platework/src/components/Button', () => ({
  Button: ({
    label,
    onPress,
    disabled,
    testID,
  }: {
    label: string;
    onPress: () => void;
    disabled?: boolean;
    testID?: string;
  }) => (
    <button data-testid={testID} disabled={disabled} onClick={onPress}>
      {label}
    </button>
  ),
}));
jest.mock('platework/src/components/TextButton', () => ({
  TextButton: ({
    label,
    onPress,
    testID,
  }: {
    label: string;
    onPress: () => void;
    testID?: string;
  }) => (
    <button data-testid={testID} onClick={onPress}>
      {label}
    </button>
  ),
}));

const mockIsBlocked = isCloudAiBlockedForAge as jest.MockedFunction<typeof isCloudAiBlockedForAge>;
const mockRecordConsent = recordAiConsent as jest.MockedFunction<typeof recordAiConsent>;
const mockSetFreeTier = SettingsService.set as jest.Mock;

function renderScreen() {
  render(
    <AiChoiceFixtureContext.Provider value={{ freeTierAvailable: true }}>
      <MusclogApiScreen />
    </AiChoiceFixtureContext.Provider>
  );
}

describe('MusclogApiScreen free-tier AI consent', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockIsBlocked.mockResolvedValue(false);
    mockRecordConsent.mockResolvedValue(undefined);
    mockSetFreeTier.mockResolvedValue(undefined);
  });

  it('shows no inline consent when selecting free tier and opens AiProviderConsentModal on Continue', async () => {
    renderScreen();

    fireEvent.click(screen.getByTestId('ai-choice-free'));

    expect(screen.queryByText('onboarding.musclogApi.dataSharingTitle')).toBeNull();
    expect(screen.queryByText('onboarding.musclogApi.dataSharingBody')).toBeNull();
    expect(screen.queryByText('onboarding.musclogApi.readPrivacyPolicy')).toBeNull();
    expect(screen.queryByText('settings.aiSettings.musclogFreeTier.consentTitle')).toBeNull();

    fireEvent.click(screen.getByTestId('ai-choice-continue'));

    await waitFor(() => {
      expect(screen.getByText('settings.aiSettings.musclogFreeTier.consentTitle')).toBeTruthy();
    });
    expect(screen.getByText(/settings\.aiSettings\.musclogFreeTier\.consentBody/)).toBeTruthy();
    expect(screen.getByText(new RegExp(AI_ACCURACY_CONSENT_KEY))).toBeTruthy();
    expect(mockRecordConsent).not.toHaveBeenCalled();
    expect(mockSetFreeTier).not.toHaveBeenCalledWith(
      SETTINGS.useMusclogFreeTier,
      expect.anything()
    );
    expect(mockNavigate).not.toHaveBeenCalled();
  });

  it('records gateway consent, enables free tier, and navigates when confirmed', async () => {
    renderScreen();

    fireEvent.click(screen.getByTestId('ai-choice-free'));
    fireEvent.click(screen.getByTestId('ai-choice-continue'));

    await waitFor(() => {
      expect(screen.getByText('settings.aiSettings.musclogFreeTier.consentConfirm')).toBeTruthy();
    });

    fireEvent.click(screen.getByText('settings.aiSettings.musclogFreeTier.consentConfirm'));

    await waitFor(() => {
      expect(mockNavigate).toHaveBeenCalledTimes(1);
    });
    expect(mockRecordConsent).toHaveBeenCalledWith('gateway');
    expect(mockSetFreeTier).toHaveBeenCalledWith(SETTINGS.useMusclogFreeTier, true);
  });

  it('does not record consent, enable free tier, or navigate when cancelled', async () => {
    renderScreen();

    fireEvent.click(screen.getByTestId('ai-choice-free'));
    fireEvent.click(screen.getByTestId('ai-choice-continue'));

    await waitFor(() => {
      expect(screen.getByText('settings.aiSettings.musclogFreeTier.consentTitle')).toBeTruthy();
    });

    fireEvent.click(screen.getByText('common.cancel'));

    await waitFor(() => {
      expect(screen.queryByText('settings.aiSettings.musclogFreeTier.consentTitle')).toBeNull();
    });
    expect(mockRecordConsent).not.toHaveBeenCalled();
    expect(mockSetFreeTier).not.toHaveBeenCalledWith(
      SETTINGS.useMusclogFreeTier,
      expect.anything()
    );
    expect(mockNavigate).not.toHaveBeenCalled();
  });

  it('blocks underage users before opening the consent modal or enabling free tier', async () => {
    mockIsBlocked.mockResolvedValueOnce(true);
    renderScreen();

    fireEvent.click(screen.getByTestId('ai-choice-free'));
    fireEvent.click(screen.getByTestId('ai-choice-continue'));

    await waitFor(() => {
      expect(mockShowSnackbar).toHaveBeenCalledWith('error', 'common.ageGate.cloudAi');
    });
    expect(screen.queryByText('settings.aiSettings.musclogFreeTier.consentTitle')).toBeNull();
    expect(mockRecordConsent).not.toHaveBeenCalled();
    expect(mockSetFreeTier).not.toHaveBeenCalledWith(
      SETTINGS.useMusclogFreeTier,
      expect.anything()
    );
    expect(mockNavigate).not.toHaveBeenCalled();
  });
});
