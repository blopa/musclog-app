import { act } from '@testing-library/react';
import { Text } from 'react-native';
import { hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';

import { AppDbReadyGate } from '@/components/AppDbReadyGate';

const mockPlatform = { isStaticExport: false };

jest.mock('@/constants/platform', () => ({
  get isStaticExport() {
    return mockPlatform.isStaticExport;
  },
}));
jest.mock('@/components/SplashLoading', () => ({
  SplashLoading: () => <div>splash</div>,
}));
jest.mock('@/components/ErrorFallbackScreen', () => ({ ErrorFallbackScreen: () => null }));
jest.mock('@/database/dbReady', () => ({
  getDbReadyError: jest.fn(() => null),
  waitForDbReady: jest.fn(async () => undefined),
}));
jest.mock('@/lang/lang', () => ({ language: 'en-US', changeLanguage: jest.fn() }));
jest.mock('@/utils/app', () => ({ reloadApp: jest.fn() }));
jest.mock('@/utils/bootErrorReporting', () => ({ captureBootException: jest.fn() }));
jest.mock('@/utils/onboardingService', () => ({
  isOnboardingCompleted: jest.fn(async () => true),
}));
jest.mock('@/utils/settingsMirror', () => ({
  getSettingsMirror: jest.fn(() => null),
  hydrateSettingsMirror: jest.fn(async () => undefined),
}));
jest.mock('@/services/installTheme', () => ({ resolveInstallTheme: jest.fn() }));

const gate = (
  <AppDbReadyGate>
    <Text>first screen</Text>
  </AppDbReadyGate>
);

it('hydrates the statically exported markup without a mismatch', async () => {
  const container = document.createElement('div');
  mockPlatform.isStaticExport = true;
  container.innerHTML = renderToString(gate);
  mockPlatform.isStaticExport = false;

  const onRecoverableError = jest.fn();
  const root = await act(async () => hydrateRoot(container, gate, { onRecoverableError }));

  expect(onRecoverableError).not.toHaveBeenCalled();
  expect(container.textContent).toBe('first screen');
  act(() => root.unmount());
});
