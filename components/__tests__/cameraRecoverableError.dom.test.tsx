import { act, render, screen } from '@testing-library/react';

import { CameraView } from '@/components/CameraView';
import { OpticalScannerCamera } from '@/components/optical/OpticalScannerCamera';
import { handleError } from '@/utils/handleError';

const mockCamera: { raise: (error: Error) => void } = { raise: () => undefined };

jest.mock('react-native-vision-camera', () => ({
  Camera: ({ onError }: { onError: (error: Error) => void }) => {
    mockCamera.raise = onError;

    return <span>camera preview</span>;
  },
  getCameraDevice: () => ({ id: 'back', hasTorch: false }),
  useCameraDevices: () => [],
  useCameraFormat: () => undefined,
  useCameraPermission: () => ({ hasPermission: true, requestPermission: jest.fn() }),
  useCodeScanner: () => undefined,
}));
jest.mock('@/hooks/useTheme', () => ({ useTheme: () => require('@/theme').darkTheme }));
jest.mock('@/utils/handleError', () => ({ handleError: jest.fn(() => Promise.resolve()) }));
jest.mock('@/utils/file', () => ({ toFileUri: (path: string) => path }));
jest.mock('@/components/SmartCameraFrame', () => ({ SmartCameraFrameOverlay: () => null }));
jest.mock('platework/src/components/Button', () => ({ Button: () => null }));
jest.mock('react-i18next', () => ({
  initReactI18next: { type: '3rdParty', init: () => undefined },
  useTranslation: () => ({ t: (key: string) => key, i18n: { language: 'en-US' } }),
}));

const cameraError = (code: string) => Object.assign(new Error(`[${code}]`), { code });

describe.each([
  ['the meal and barcode camera', () => <CameraView />],
  ['the transfer scanner', () => <OpticalScannerCamera active onCodeScanned={jest.fn()} />],
])('%s', (_, camera) => {
  let consoleError: jest.SpyInstance;

  beforeEach(() => {
    jest.mocked(handleError).mockClear();
    consoleError = jest.spyOn(console, 'error').mockImplementation(() => undefined);
  });

  afterEach(() => consoleError.mockRestore());

  it('stays up while Android is reopening the camera by itself', () => {
    render(camera());

    act(() => mockCamera.raise(cameraError('session/recoverable-error')));

    expect(screen.getByText('camera preview')).toBeTruthy();
    expect(handleError).not.toHaveBeenCalled();
  });

  it('shows the unavailable screen for an error it cannot recover from', () => {
    render(camera());

    act(() => mockCamera.raise(cameraError('unknown/unknown')));

    expect(screen.getByText('camera.unavailable.title')).toBeTruthy();
    expect(handleError).toHaveBeenCalled();
  });
});
