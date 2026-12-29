/** @jest-environment jsdom */
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import React from 'react';

import { OpticalScannerCamera } from '@/components/optical/OpticalScannerCamera.web';

jest.mock('react-i18next', () => {
  const value = { t: (key: string) => key };
  return { useTranslation: () => value };
});
jest.mock('@/hooks/useTheme', () => ({ useTheme: () => require('@/theme').darkTheme }));
jest.mock('@/components/SmartCameraFrame', () => ({ SmartCameraFrameOverlay: () => null }));
jest.mock('platework/src/components/Button', () => ({
  Button: ({ label, onPress }: { label: string; onPress: () => void }) => (
    <button onClick={onPress} type="button">
      {label}
    </button>
  ),
}));
jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));
jest.mock('@/utils/optical/webQrDecode', () => ({ createOpticalWebQrDecoder: jest.fn() }));

const getUserMedia = jest.fn();

const BLOCKED_TITLE = 'opticalTransfer.receive.cameraPermissionTitle';

function refusal(name: string) {
  const error = new Error(name);
  error.name = name;
  return Promise.reject(error);
}

describe('OpticalScannerCamera (web)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: { getUserMedia },
    });
  });

  it('shows the permission screen when the browser refuses the camera', async () => {
    getUserMedia.mockImplementation(() => refusal('NotAllowedError'));

    render(<OpticalScannerCamera active onCodeScanned={jest.fn()} />);

    await waitFor(() => expect(screen.getByText(BLOCKED_TITLE)).toBeTruthy());
  });

  it('shows the no-camera message when there is no camera at all', async () => {
    getUserMedia.mockImplementation(() => refusal('NotFoundError'));

    render(<OpticalScannerCamera active onCodeScanned={jest.fn()} />);

    await waitFor(() => expect(screen.getByText('opticalTransfer.receive.noCamera')).toBeTruthy());
    expect(screen.queryByText(BLOCKED_TITLE)).toBeNull();
  });

  it('leaves the permission screen the moment Try again is pressed and asks the browser again', async () => {
    getUserMedia.mockImplementation(() => refusal('NotAllowedError'));
    render(<OpticalScannerCamera active onCodeScanned={jest.fn()} />);
    await waitFor(() => expect(screen.getByText(BLOCKED_TITLE)).toBeTruthy());

    getUserMedia.mockImplementation(() => new Promise(() => {}));
    act(() => {
      fireEvent.click(screen.getByText('opticalTransfer.retry'));
    });

    expect(screen.queryByText(BLOCKED_TITLE)).toBeNull();
    expect(getUserMedia).toHaveBeenCalledTimes(2);
  });

  it('asks for the camera only while active', () => {
    render(<OpticalScannerCamera active={false} onCodeScanned={jest.fn()} />);

    expect(getUserMedia).not.toHaveBeenCalled();
  });
});
