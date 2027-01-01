import AsyncStorage from '@react-native-async-storage/async-storage';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import React from 'react';

import PersonalizedGoalsScreen from '@/app/app/onboarding/personalized-goals';
import QuickBodyStatsScreen from '@/app/app/onboarding/quick-body-stats';
import QuickGoalsScreen from '@/app/app/onboarding/quick-goals';
import TrainingSetupScreen from '@/app/app/onboarding/training-setup';
import { TRAINING_SETUP_DATA } from '@/constants/misc';
import { handleError } from '@/utils/handleError';

const mockNavigate = jest.fn();
const mockBack = jest.fn();
const mockMergeQuickSetupData = jest.fn(async () => undefined);
const mockMergePersonalizedSetup = jest.fn(async () => undefined);
const mockReadPersonalizedSetup = jest.fn(async () => ({}));
const mockSetCurrentOnboardingStep = jest.fn(async () => undefined);
const mockSaveQuickBodyProfile = jest.fn(async () => null);
const mockGetLocalBodyMetricsPrefill = jest.fn(async () => ({
  weight: '',
  height: '',
  bodyFat: null,
  health: null,
  found: false,
}));
const mockEnableSync = jest.fn(async () => undefined);

jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));
jest.mock('@/hooks/useTheme', () => ({ useTheme: () => require('@/theme').darkTheme }));
jest.mock('platework/src/hooks/useDisplayFont', () => ({ useDisplayFont: () => undefined }));
jest.mock('@/hooks/useSettings', () => ({
  useSettings: () => ({ units: 'metric', trackingFocus: 'both', trackingFocusKey: 'both' }),
}));
jest.mock('@/hooks/useSyncTracking', () => ({
  useSyncTracking: () => ({ enableSync: mockEnableSync }),
}));
jest.mock('@/services/quickSetup', () => ({
  readQuickSetupData: jest.fn(async () => ({})),
  mergeQuickSetupData: (...args: unknown[]) => mockMergeQuickSetupData(...(args as [])),
  saveQuickBodyProfile: (...args: unknown[]) => mockSaveQuickBodyProfile(...args),
}));
jest.mock('@/utils/onboardingDraft', () => ({
  mergePersonalizedSetup: (...args: unknown[]) => mockMergePersonalizedSetup(...(args as [])),
  readPersonalizedSetup: () => mockReadPersonalizedSetup(),
}));
jest.mock('@/utils/onboardingService', () => ({
  setCurrentOnboardingStep: (...args: unknown[]) => mockSetCurrentOnboardingStep(...(args as [])),
}));
jest.mock('@/hooks/useHealthBodyMetricsPrefill', () => ({
  getLocalBodyMetricsPrefill: (...args: unknown[]) =>
    mockGetLocalBodyMetricsPrefill(...(args as [])),
}));
jest.mock('@/services/healthBodyMetricsPrefill', () => ({
  isHealthProfileAvailable: async () => false,
  requestHealthProfileAccess: async () => ({ grantedAny: false }),
  fetchHealthProfile: async () => ({}),
}));
jest.mock('@/database/services/SettingsService', () => ({
  SettingsService: {
    get: require('@/database/services/__tests__/settingsGetMock').settingsGetMock({
      units: 'metric',
    }),
  },
}));
jest.mock('react-i18next', () => ({
  initReactI18next: { type: '3rdParty', init: () => undefined },
  useTranslation: () => ({
    t: (key: string) => key,
    i18n: { resolvedLanguage: 'en-US', language: 'en-US' },
  }),
}));
jest.mock('expo-router', () => ({
  useRouter: () => ({ navigate: mockNavigate, back: mockBack, canGoBack: () => true }),
  useLocalSearchParams: () => ({}),
}));
jest.mock('@/components/onboarding/OnboardingScrollScaffold', () => ({
  OnboardingScrollScaffold: ({
    children,
    footer,
  }: {
    children: React.ReactNode;
    footer?: React.ReactNode;
  }) => (
    <div>
      {children}
      {footer}
    </div>
  ),
}));
jest.mock('@/components/QuickSetupProgressBar', () => ({ QuickSetupProgressBar: () => null }));
jest.mock('@/components/onboarding/MoreSetupOptionsLink', () => ({
  MoreSetupOptionsLink: () => null,
}));
jest.mock('@/components/MaybeLaterButton', () => ({ MaybeLaterButton: () => null }));
jest.mock('@/components/modals/HeightPickerModal', () => ({ HeightPickerModal: () => null }));
jest.mock('@/components/modals/HeightPickerInput', () => ({ HeightPickerInput: () => null }));
jest.mock('@/components/BirthdayNotes', () => ({ BirthdayNotes: () => null }));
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
jest.mock('platework/src/components/TextInput', () => ({
  TextInput: ({
    label,
    value,
    onChangeText,
  }: {
    label: string;
    value: string;
    onChangeText: (text: string) => void;
  }) => (
    <label>
      {label}
      <input value={value} onChange={(e) => onChangeText(e.target.value)} />
    </label>
  ),
}));

const failure = () => new Error('disk full');
const mockedHandleError = handleError as jest.MockedFunction<typeof handleError>;

const pressButton = (label: string) => {
  fireEvent.click(screen.getByText(label));
};

describe('onboarding screens surface save failures', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockMergeQuickSetupData.mockResolvedValue(undefined);
    mockMergePersonalizedSetup.mockResolvedValue(undefined);
    mockReadPersonalizedSetup.mockResolvedValue({});
    mockSetCurrentOnboardingStep.mockResolvedValue(undefined);
    mockSaveQuickBodyProfile.mockResolvedValue(null);
    mockGetLocalBodyMetricsPrefill.mockResolvedValue({
      weight: '',
      height: '',
      bodyFat: null,
      health: null,
      found: false,
    });
  });

  describe('quick-goals', () => {
    it('reports the failure and stays on the screen when the write rejects', async () => {
      mockMergeQuickSetupData.mockRejectedValueOnce(failure());

      render(<QuickGoalsScreen />);
      pressButton('onboarding.quickGoals.continue');

      await waitFor(() => {
        expect(mockedHandleError).toHaveBeenCalledWith(
          expect.any(Error),
          'quickGoals.handleContinue',
          expect.anything()
        );
      });
      expect(mockNavigate).not.toHaveBeenCalled();
    });

    it('navigates onward when the write resolves', async () => {
      render(<QuickGoalsScreen />);
      pressButton('onboarding.quickGoals.continue');

      await waitFor(() => {
        expect(mockNavigate).toHaveBeenCalledTimes(1);
      });
      expect(mockedHandleError).not.toHaveBeenCalled();
    });
  });

  describe('training-setup', () => {
    it('reports the failure and stays on the screen when storage rejects', async () => {
      const setItem = jest.spyOn(AsyncStorage, 'setItem').mockRejectedValueOnce(failure());

      render(<TrainingSetupScreen />);
      pressButton('onboarding.trainingSetup.continue');

      await waitFor(() => {
        expect(mockedHandleError).toHaveBeenCalledWith(
          expect.any(Error),
          'trainingSetup.handleContinue',
          expect.anything()
        );
      });
      expect(setItem).toHaveBeenCalledWith(TRAINING_SETUP_DATA, expect.any(String));
      expect(mockNavigate).not.toHaveBeenCalled();
      setItem.mockRestore();
    });

    it('navigates onward when storage resolves', async () => {
      const setItem = jest.spyOn(AsyncStorage, 'setItem').mockResolvedValueOnce(undefined);

      render(<TrainingSetupScreen />);
      pressButton('onboarding.trainingSetup.continue');

      await waitFor(() => {
        expect(mockNavigate).toHaveBeenCalledTimes(1);
      });
      expect(mockedHandleError).not.toHaveBeenCalled();
      setItem.mockRestore();
    });
  });

  describe('personalized-goals', () => {
    it('reports the failure and stays on the screen when the write rejects', async () => {
      mockMergePersonalizedSetup.mockRejectedValueOnce(failure());

      render(<PersonalizedGoalsScreen />);
      pressButton('onboarding.quickGoals.continue');

      await waitFor(() => {
        expect(mockedHandleError).toHaveBeenCalledWith(
          expect.any(Error),
          'personalizedGoals.handleContinue',
          expect.anything()
        );
      });
      expect(mockSetCurrentOnboardingStep).not.toHaveBeenCalled();
      expect(mockNavigate).not.toHaveBeenCalled();
    });

    it('navigates onward when the write resolves', async () => {
      render(<PersonalizedGoalsScreen />);
      pressButton('onboarding.quickGoals.continue');

      await waitFor(() => {
        expect(mockNavigate).toHaveBeenCalledTimes(1);
      });
      expect(mockSetCurrentOnboardingStep).toHaveBeenCalledTimes(1);
      expect(mockedHandleError).not.toHaveBeenCalled();
    });
  });

  describe('quick-body-stats', () => {
    const storedPrefill = { weight: '72', height: '178', bodyFat: null, health: null, found: true };

    const continueWhenFilled = async () => {
      await waitFor(() => {
        expect(
          (screen.getByLabelText('onboarding.quickBodyStats.weight') as HTMLInputElement).value
        ).toBe('72');
      });
      pressButton('onboarding.quickBodyStats.continue');
    };

    it('reports the failure and stays on the screen when the profile save rejects', async () => {
      mockGetLocalBodyMetricsPrefill.mockResolvedValueOnce(storedPrefill);
      mockSaveQuickBodyProfile.mockRejectedValueOnce(failure());

      render(<QuickBodyStatsScreen />);
      await continueWhenFilled();

      await waitFor(() => {
        expect(mockedHandleError).toHaveBeenCalledWith(
          expect.any(Error),
          'quickBodyStats.handleContinue',
          expect.anything()
        );
      });
      expect(mockNavigate).not.toHaveBeenCalled();
      expect(mockBack).not.toHaveBeenCalled();
    });

    it('navigates onward when the profile save resolves', async () => {
      mockGetLocalBodyMetricsPrefill.mockResolvedValueOnce(storedPrefill);

      render(<QuickBodyStatsScreen />);
      await continueWhenFilled();

      await waitFor(() => {
        expect(mockNavigate).toHaveBeenCalledTimes(1);
      });
      expect(mockSaveQuickBodyProfile).toHaveBeenCalledTimes(1);
      expect(mockedHandleError).not.toHaveBeenCalled();
    });
  });
});
