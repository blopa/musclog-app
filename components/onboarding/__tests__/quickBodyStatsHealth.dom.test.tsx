import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import React from 'react';

import QuickBodyStatsScreen from '@/app/app/onboarding/quick-body-stats';
import { MS_PER_SOLAR_DAY } from '@/utils/calendarDate';
import type { HealthProfile } from '@/utils/healthProfilePrefill';

const mockNavigate = jest.fn();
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
  SettingsService: { getUnits: jest.fn(async () => 'metric') },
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
  useRouter: () => ({ navigate: mockNavigate }),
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
jest.mock('@/components/modals/HeightPickerModal', () => ({ HeightPickerModal: () => null }));
jest.mock('@/components/modals/HeightPickerInput', () => ({ HeightPickerInput: () => null }));
jest.mock('@/components/BirthdayNotes', () => ({ BirthdayNotes: () => null }));
jest.mock('@/components/theme/Button', () => ({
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
jest.mock('@/components/theme/TextInput', () => ({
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
  });

  it('auto-continues when Health delivers a recent weight and height', async () => {
    const now = Date.now();
    mockFetchHealthProfile.mockResolvedValue({
      weight: { kg: 72, measuredAtMs: now - 5 * MS_PER_SOLAR_DAY, externalId: 'hc-w' },
      height: { cm: 178, measuredAtMs: now - 1000 * MS_PER_SOLAR_DAY, externalId: 'hc-h' },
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
      height: { cm: 178, measuredAtMs: now - 1000 * MS_PER_SOLAR_DAY, externalId: 'hc-h' },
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
