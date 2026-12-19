/**
 * @jest-environment jsdom
 */

import { act, renderHook, waitFor } from '@testing-library/react';
import { Platform } from 'react-native';

import { useHealthConnectPermissions } from '@/hooks/useHealthConnectPermissions';
import { HealthConnectError, HealthConnectErrorCode } from '@/services/healthConnectErrors';

const mockShowSnackbar = jest.fn();
const mockRequestPermissions = jest.fn();

jest.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string) => key,
  }),
}));

jest.mock('@/lang/lang', () => ({
  __esModule: true,
  default: { t: (key: string) => key },
}));

jest.mock('@/context/SnackbarContext', () => ({
  useSnackbar: () => ({ showSnackbar: mockShowSnackbar }),
}));

jest.mock('@/services/healthConnect', () => ({
  HealthConnectStatus: {
    NOT_INITIALIZED: 'NOT_INITIALIZED',
    AVAILABLE: 'AVAILABLE',
  },
  healthConnectService: {
    initializeHealthConnect: jest.fn(async () => undefined),
    getStatus: () => 'AVAILABLE',
    hasAllRequiredPermissions: jest.fn(async () => false),
    hasAnyPermission: jest.fn(async () => false),
    getPermissionStats: jest.fn(async () => null),
    requestPermissions: (...args: unknown[]) => mockRequestPermissions(...args),
  },
}));

jest.mock('@/utils/healthPermissionCancellations', () => ({
  getPermissionDismissals: jest.fn(async () => 0),
  isPermissionPromptLocked: () => false,
  recordPermissionOutcome: jest.fn(),
  resetPermissionDismissals: jest.fn(),
}));

describe('useHealthConnectPermissions errors', () => {
  const originalPlatform = Platform.OS;

  beforeEach(() => {
    jest.clearAllMocks();
    Object.defineProperty(Platform, 'OS', { configurable: true, value: 'ios' });
  });

  afterEach(() => {
    Object.defineProperty(Platform, 'OS', { configurable: true, value: originalPlatform });
  });

  it('turns a raw native failure into a HealthConnectError', async () => {
    const nativeError = new Error('Authorization request failed');
    mockRequestPermissions.mockRejectedValue(nativeError);
    const { result } = renderHook(() => useHealthConnectPermissions());
    await waitFor(() => expect(result.current.isAvailable).toBe(true));

    await act(async () => {
      await expect(result.current.requestPermissions()).resolves.toBe(false);
    });

    expect(result.current.error).toBeInstanceOf(HealthConnectError);
    expect(result.current.error?.code).toBe(HealthConnectErrorCode.UNKNOWN_ERROR);
    expect(result.current.error?.originalError).toBe(nativeError);
    expect(mockShowSnackbar).toHaveBeenCalledWith('error', 'snackbar.healthConnect.unknownError');
  });
});
