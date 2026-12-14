import { render, screen, waitFor } from '@testing-library/react';
import { Text } from 'react-native';

import { AppDbReadyGate } from '@/components/AppDbReadyGate';
import { waitForDbReady } from '@/database/dbReady';
import { resolveInstallTheme } from '@/services/installTheme';
import { isOnboardingCompleted } from '@/utils/onboardingService';

jest.mock('@/components/SplashLoading', () => ({ SplashLoading: () => null }));
jest.mock('@/components/ErrorFallbackScreen', () => ({ ErrorFallbackScreen: () => null }));
jest.mock('@/constants/platform', () => ({ isStaticExport: false }));
jest.mock('@/database/dbReady', () => ({
  getDbReadyError: jest.fn(() => null),
  waitForDbReady: jest.fn(async () => undefined),
}));
jest.mock('@/lang/lang', () => ({ language: 'en-US', changeLanguage: jest.fn() }));
jest.mock('@/utils/app', () => ({ reloadApp: jest.fn() }));
jest.mock('@/utils/bootErrorReporting', () => ({ captureBootException: jest.fn() }));
jest.mock('@/utils/onboardingService', () => ({ isOnboardingCompleted: jest.fn() }));
jest.mock('@/utils/settingsMirror', () => ({
  getSettingsMirror: jest.fn(() => null),
  hydrateSettingsMirror: jest.fn(async () => undefined),
}));
jest.mock('@/services/installTheme', () => ({
  resolveInstallTheme: jest.fn(async () => undefined),
}));

const renderGate = () =>
  render(
    <AppDbReadyGate>
      <Text>first screen</Text>
    </AppDbReadyGate>
  );

describe('AppDbReadyGate install theme', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('resolves the install theme before showing a new install its first screen', async () => {
    jest.mocked(isOnboardingCompleted).mockResolvedValue(false);
    let release!: () => void;
    jest.mocked(resolveInstallTheme).mockReturnValue(
      new Promise<void>((resolve) => {
        release = resolve;
      })
    );

    renderGate();

    await waitFor(() => expect(resolveInstallTheme).toHaveBeenCalled());
    expect(screen.queryByText('first screen')).toBeNull();

    release();
    await waitFor(() => expect(screen.queryByText('first screen')).not.toBeNull());
    expect(waitForDbReady).not.toHaveBeenCalled();
  });

  it('never looks at the install source for a person who finished onboarding', async () => {
    jest.mocked(isOnboardingCompleted).mockResolvedValue(true);

    renderGate();

    await waitFor(() => expect(screen.queryByText('first screen')).not.toBeNull());
    expect(resolveInstallTheme).not.toHaveBeenCalled();
    expect(waitForDbReady).toHaveBeenCalled();
  });
});
