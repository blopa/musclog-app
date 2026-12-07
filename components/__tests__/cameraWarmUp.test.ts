import * as Sentry from '@sentry/react-native';

import { runCameraWarmUp } from '@/components/cameraWarmUp';

const mockCaptureMessage = Sentry.captureMessage as jest.Mock;
const mockFileDelete = jest.fn();
let mockFileExists = true;
let mockFileConstructorError: Error | null = null;

jest.mock('@sentry/react-native', () => ({
  captureMessage: jest.fn(),
}));

jest.mock('expo-file-system', () => ({
  File: jest.fn().mockImplementation((uri: string) => {
    if (mockFileConstructorError) {
      throw mockFileConstructorError;
    }
    return {
      uri,
      get exists() {
        return mockFileExists;
      },
      delete: mockFileDelete,
    };
  }),
}));

describe('runCameraWarmUp', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockFileExists = true;
    mockFileConstructorError = null;
  });

  it('fires a single silent capture and deletes the throwaway photo', async () => {
    const takePhoto = jest.fn().mockResolvedValue({ uri: 'file:///warmup.jpg' });

    await runCameraWarmUp(takePhoto);

    expect(takePhoto).toHaveBeenCalledTimes(1);
    expect(takePhoto).toHaveBeenCalledWith({ shutterSound: false });
    expect(mockFileDelete).toHaveBeenCalledTimes(1);
  });

  it('skips deletion when the throwaway photo no longer exists', async () => {
    mockFileExists = false;
    const takePhoto = jest.fn().mockResolvedValue({ uri: 'file:///warmup.jpg' });

    await runCameraWarmUp(takePhoto);

    expect(mockFileDelete).not.toHaveBeenCalled();
  });

  it('resolves instead of rejecting when the capture fails', async () => {
    const takePhoto = jest.fn().mockRejectedValue(new Error('camera not ready'));

    await expect(runCameraWarmUp(takePhoto)).resolves.toBeUndefined();
  });

  it('resolves instead of rejecting when file cleanup throws', async () => {
    mockFileConstructorError = new Error('filesystem unavailable');
    const takePhoto = jest.fn().mockResolvedValue({ uri: 'file:///warmup.jpg' });

    await expect(runCameraWarmUp(takePhoto)).resolves.toBeUndefined();
  });

  it('reports a real capture failure to Sentry when the session is still alive', async () => {
    const takePhoto = jest.fn().mockRejectedValue(new Error('camera stalled'));

    await runCameraWarmUp(takePhoto, () => true);

    expect(mockCaptureMessage).toHaveBeenCalledWith(
      'camera-warm-up-failed',
      expect.objectContaining({ level: 'warning' })
    );
  });

  it('does not report to Sentry when the session was torn down mid-capture', async () => {
    const takePhoto = jest.fn().mockRejectedValue(new Error('session closed'));

    await runCameraWarmUp(takePhoto, () => false);

    expect(mockCaptureMessage).not.toHaveBeenCalled();
  });

  it('does not report a capture CameraX aborted while the camera stayed mounted', async () => {
    const takePhoto = jest.fn().mockRejectedValue(new Error('Camera is closed.'));

    await runCameraWarmUp(takePhoto, () => true);

    expect(mockCaptureMessage).not.toHaveBeenCalled();
  });

  it('reports a stalled capture that only ended when the session closed', async () => {
    jest.useFakeTimers();
    const takePhoto = jest.fn().mockImplementation(async () => {
      jest.advanceTimersByTime(6000);
      throw new Error('Camera is closed.');
    });

    await runCameraWarmUp(takePhoto, () => true);
    jest.useRealTimers();

    expect(mockCaptureMessage).toHaveBeenCalledWith(
      'camera-warm-up-failed',
      expect.objectContaining({ extra: { durationMs: 6000, error: 'Camera is closed.' } })
    );
  });
});
