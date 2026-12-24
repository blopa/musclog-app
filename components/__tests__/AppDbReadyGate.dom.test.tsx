import { act, render, screen, waitFor } from '@testing-library/react';
import { Text } from 'react-native';

import { AppDbReadyGate } from '@/components/AppDbReadyGate';
import { waitForDbReady } from '@/database/dbReady';
import { resolveInstallTheme } from '@/services/installTheme';
import { finishBootProgress, startBootProgress } from '@/utils/bootProgress';
import { isOnboardingCompleted } from '@/utils/onboardingService';

jest.mock('@/components/SplashLoading', () => ({
  SplashLoading: () => {
    const { BootProgressBar } = jest.requireActual('@/components/BootProgressBar');
    return <BootProgressBar />;
  },
}));
jest.mock('react-native-safe-area-context', () => ({ initialWindowMetrics: null }));
jest.mock('@/hooks/useBootColors', () => ({
  useBootColors: () => ({
    textTertiary: '#888888',
    surfaceAccent: '#112233',
    brandPrimary: '#00ff88',
  }),
}));
jest.mock('@/components/ErrorFallbackScreen', () => ({ ErrorFallbackScreen: () => null }));
jest.mock('@/constants/platform', () => ({ isStaticExport: false }));
jest.mock('@/database/dbReady', () => ({
  getDbReadyError: jest.fn(() => null),
  waitForDbReady: jest.fn(async () => undefined),
}));
jest.mock('@/lang/lang', () => ({
  language: 'en-US',
  changeLanguage: jest.fn(),
  t: (key: string) => key,
}));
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

describe('AppDbReadyGate progress reveal', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.clearAllMocks();
    jest.mocked(isOnboardingCompleted).mockResolvedValue(true);
  });

  afterEach(() => {
    finishBootProgress();
    jest.useRealTimers();
  });

  it.each([80, 320])(
    'shows the first screen immediately when boot completes at %i ms',
    async (ms) => {
      let release!: () => void;
      jest.mocked(waitForDbReady).mockReturnValueOnce(
        new Promise<void>((resolve) => {
          release = resolve;
        })
      );

      startBootProgress([1]);
      renderGate();
      await act(async () => {});
      expect(waitForDbReady).toHaveBeenCalled();
      expect(screen.queryByText('first screen')).toBeNull();

      act(() => jest.advanceTimersByTime(ms));
      expect(Boolean(screen.queryByText('common.bootMayTakeMinutes'))).toBe(ms >= 200);

      const finishedAt = Date.now();
      await act(async () => {
        finishBootProgress();
        release();
      });
      expect(screen.getByText('first screen')).toBeTruthy();
      expect(screen.queryByText('common.bootMayTakeMinutes')).toBeNull();
      expect(Date.now()).toBe(finishedAt);
    }
  );
});
