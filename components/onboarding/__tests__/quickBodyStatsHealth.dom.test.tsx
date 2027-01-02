import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import React from 'react';

import QuickBodyStatsScreen from '@/app/app/onboarding/quick-body-stats';
import { MS_PER_SOLAR_DAY } from '@/utils/calendarDate';
import type { HealthProfile } from '@/utils/healthProfilePrefill';

const mockNavigate = jest.fn();
const mockBack = jest.fn();
let mockParams: { edit?: string } = {};
const mockEnableSync = jest.fn(async () => undefined);
const mockIsHealthProfileAvailable = jest.fn(async () => true);
const mockRequestHealthProfileAccess = jest.fn(async () => ({ grantedAny: true }));
const mockFetchHealthProfile = jest.fn<Promise<HealthProfile>, [number?]>(async () => ({}));
const mockSaveQuickBodyProfile = jest.fn(async () => null);
const mockReadQuickSetupData = jest.fn(async () => ({}));
const mockGetLocalBodyMetricsPrefill = jest.fn(async () => ({
  weight: '',
  height: '',
  bodyFat: null,
  health: null,
  found: false,
}));

jest.mock('@/hooks/useTheme', () => ({ useTheme: () => require('@/theme').darkTheme }));
jest.mock('@/hooks/useSettings', () => ({
  useSettings: () => ({ units: 'metric', trackingFocus: 'both' }),
}));
jest.mock('@/hooks/useSyncTracking', () => ({
  useSyncTracking: () => ({ enableSync: mockEnableSync }),
}));
jest.mock('@/database/services/SettingsService', () => ({
  SettingsService: {
    get: require('@/database/services/__tests__/settingsGetMock').settingsGetMock({
      units: 'metric',
    }),
  },
}));
jest.mock('@/hooks/useHealthBodyMetricsPrefill', () => ({
  getLocalBodyMetricsPrefill: (...args: unknown[]) => mockGetLocalBodyMetricsPrefill(...args),
}));
jest.mock('@/services/healthBodyMetricsPrefill', () => ({
  isHealthProfileAvailable: () => mockIsHealthProfileAvailable(),
  requestHealthProfileAccess: () => mockRequestHealthProfileAccess(),
  fetchHealthProfile: (now?: number) => mockFetchHealthProfile(now),
}));
jest.mock('@/services/quickSetup', () => ({
  readQuickSetupData: () => mockReadQuickSetupData(),
  saveQuickBodyProfile: (...args: unknown[]) => mockSaveQuickBodyProfile(...args),
}));
jest.mock('react-i18next', () => ({
  initReactI18next: { type: '3rdParty', init: () => undefined },
  useTranslation: () => ({
    t: (key: string, options?: Record<string, unknown>) =>
      options ? `${key}|${JSON.stringify(options)}` : key,
    i18n: { resolvedLanguage: 'en-US', language: 'en-US' },
  }),
}));
jest.mock('expo-router', () => ({
  useRouter: () => ({ navigate: mockNavigate, back: mockBack, canGoBack: () => true }),
  useLocalSearchParams: () => mockParams,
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

describe('QuickBodyStatsScreen Health prefill', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockIsHealthProfileAvailable.mockResolvedValue(true);
    mockRequestHealthProfileAccess.mockResolvedValue({ grantedAny: true });
    mockFetchHealthProfile.mockResolvedValue({});
    mockParams = {};
  });

  const storedPrefill = { weight: '72', height: '178', bodyFat: null, health: null, found: true };

  const fieldValue = (label: string) => (screen.getByLabelText(label) as HTMLInputElement).value;

  const continueWhenFilled = async () => {
    await waitFor(() => {
      expect(fieldValue('onboarding.quickBodyStats.weight')).toBe('72');
    });
    fireEvent.click(screen.getByText('onboarding.quickBodyStats.continue'));
    await waitFor(() => {
      expect(mockSaveQuickBodyProfile).toHaveBeenCalledTimes(1);
    });
  };

  it('saves no measurement when the stored values are left untouched', async () => {
    mockGetLocalBodyMetricsPrefill.mockResolvedValueOnce(storedPrefill);

    render(<QuickBodyStatsScreen />);
    await continueWhenFilled();

    expect(mockSaveQuickBodyProfile).toHaveBeenCalledWith(
      expect.objectContaining({ weight: undefined, height: undefined }),
      { buildPlan: true }
    );
  });

  it('goes back to the results screen after an edit', async () => {
    mockParams = { edit: 'true' };
    mockGetLocalBodyMetricsPrefill.mockResolvedValueOnce(storedPrefill);

    render(<QuickBodyStatsScreen />);
    await waitFor(() => {
      expect(fieldValue('onboarding.quickBodyStats.weight')).toBe('72');
    });
    fireEvent.change(screen.getByLabelText('onboarding.quickBodyStats.weight'), {
      target: { value: '80' },
    });
    fireEvent.click(screen.getByText('onboarding.quickBodyStats.continue'));

    await waitFor(() => {
      expect(mockBack).toHaveBeenCalledTimes(1);
    });
    expect(mockNavigate).not.toHaveBeenCalled();
    expect(mockSaveQuickBodyProfile).toHaveBeenCalledWith(
      expect.objectContaining({
        weight: expect.objectContaining({ value: 80 }),
        height: undefined,
      }),
      { buildPlan: true }
    );
  });

  it('does not save a Health value outside the body limits', async () => {
    const now = Date.now();
    mockGetLocalBodyMetricsPrefill.mockResolvedValueOnce(storedPrefill);
    mockFetchHealthProfile.mockResolvedValue({
      weight: { value: 900, date: now - MS_PER_SOLAR_DAY, externalId: 'hc-bad' },
      height: { value: 178, date: now - 1000 * MS_PER_SOLAR_DAY, externalId: 'hc-h' },
    });

    render(<QuickBodyStatsScreen />);
    await waitFor(() => {
      expect(fieldValue('onboarding.quickBodyStats.weight')).toBe('72');
    });
    fireEvent.click(screen.getByTestId('quick-health-prefill'));
    await screen.findByTestId('quick-health-note');
    await continueWhenFilled();

    expect(mockSaveQuickBodyProfile).toHaveBeenCalledWith(
      expect.objectContaining({
        weight: undefined,
        height: expect.objectContaining({ externalId: 'hc-h' }),
      }),
      { buildPlan: true }
    );
  });

  it('auto-continues when Health delivers a recent weight and height', async () => {
    const now = Date.now();
    mockFetchHealthProfile.mockResolvedValue({
      weight: { value: 72, date: now - 5 * MS_PER_SOLAR_DAY, externalId: 'hc-w' },
      height: { value: 178, date: now - 1000 * MS_PER_SOLAR_DAY, externalId: 'hc-h' },
    });

    render(<QuickBodyStatsScreen />);
    const healthBtn = await screen.findByTestId('quick-health-prefill');
    fireEvent.click(healthBtn);

    await waitFor(() => {
      expect(mockSaveQuickBodyProfile).toHaveBeenCalledTimes(1);
    });
    expect(mockSaveQuickBodyProfile).toHaveBeenCalledWith(
      expect.objectContaining({
        weight: expect.objectContaining({ value: 72, externalId: 'hc-w' }),
        height: expect.objectContaining({ value: 178, externalId: 'hc-h' }),
        healthSource: expect.objectContaining({ weightKg: 72, heightCm: 178 }),
      }),
      { buildPlan: true }
    );
    expect(mockEnableSync).toHaveBeenCalledTimes(1);
    expect(mockNavigate).toHaveBeenCalledWith(
      '/app/onboarding/nutrition-goals-results?aiGenerated=true&quickSetup=true'
    );
  });

  it('stays prefilled with a note when Health only returns height', async () => {
    const now = Date.now();
    mockFetchHealthProfile.mockResolvedValue({
      height: { value: 178, date: now - 1000 * MS_PER_SOLAR_DAY, externalId: 'hc-h' },
    });

    render(<QuickBodyStatsScreen />);
    const healthBtn = await screen.findByTestId('quick-health-prefill');
    fireEvent.click(healthBtn);

    const note = await screen.findByTestId('quick-health-note');
    expect(note.textContent).toBe('onboarding.quickBodyStats.health.foundHeightOnly');
    expect(mockNavigate).not.toHaveBeenCalled();
    expect(
      (screen.getByLabelText('onboarding.quickBodyStats.height') as HTMLInputElement).value
    ).toBe('178');
  });

  it('shows the manual form with a note when permission is denied', async () => {
    mockRequestHealthProfileAccess.mockResolvedValue({ grantedAny: false });

    render(<QuickBodyStatsScreen />);
    const healthBtn = await screen.findByTestId('quick-health-prefill');
    fireEvent.click(healthBtn);

    const note = await screen.findByTestId('quick-health-note');
    expect(note.textContent).toMatch(/^onboarding\.quickBodyStats\.health\.denied/);
    expect(mockFetchHealthProfile).not.toHaveBeenCalled();
    expect(mockNavigate).not.toHaveBeenCalled();
  });

  it('hides the Health card when Health is unavailable (e.g. web)', async () => {
    mockIsHealthProfileAvailable.mockResolvedValue(false);

    render(<QuickBodyStatsScreen />);
    await waitFor(() => {
      expect(mockIsHealthProfileAvailable).toHaveBeenCalled();
    });
    expect(screen.queryByTestId('quick-health-prefill')).toBeNull();
  });
});
