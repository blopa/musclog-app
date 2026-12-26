import { act, render } from '@testing-library/react';
import { type ReactElement, useEffect, useRef } from 'react';

import type { CameraMode } from '@/constants/camera';
import { SmartCameraProvider, useSmartCamera } from '@/context/SmartCameraContext';

const mockBarcodeModal = jest.fn();
const mockSmartModal = jest.fn();

jest.mock('@/components/CameraView', () => ({
  useHasCamera: () => true,
  useCameraPermissions: () => [
    { granted: false, status: 'restricted', canAskAgain: false, expires: 'never' },
    jest.fn(),
  ],
}));

jest.mock('@/components/modals/BarcodeCameraModal', () => ({
  BarcodeCameraModal: (props: unknown) => {
    mockBarcodeModal(props);
    return null;
  },
}));

jest.mock('@/components/modals/SmartCameraModal', () => ({
  __esModule: true,
  default: (props: unknown) => {
    mockSmartModal(props);
    return null;
  },
}));

const mockSettings = {
  isAiConfigured: false,
  isAiMealPhotoEnabled: false,
  useOcrBeforeAi: false,
  allInOneCamera: false,
};

jest.mock('@/hooks/useSettings', () => ({
  useSettings: () => mockSettings,
}));

function Opener({ barcode }: { barcode: boolean }) {
  const { openCamera } = useSmartCamera();

  useEffect(() => {
    openCamera(barcode ? { onBarcodeScanned: jest.fn() } : undefined);
  }, [openCamera, barcode]);

  return null;
}

describe('SmartCameraProvider permission status', () => {
  beforeEach(() => {
    mockBarcodeModal.mockClear();
    mockSmartModal.mockClear();
    mockSettings.allInOneCamera = false;
  });

  it('forwards the detailed status to the barcode modal', async () => {
    await act(async () => {
      render(
        <SmartCameraProvider>
          <Opener barcode />
        </SmartCameraProvider>
      );
    });

    expect(mockBarcodeModal.mock.calls.at(-1)?.[0]).toMatchObject({
      permissionGranted: false,
      permissionStatus: 'restricted',
    });
  });

  it('forwards the detailed status to the smart camera modal', async () => {
    await act(async () => {
      render(
        <SmartCameraProvider>
          <Opener barcode={false} />
        </SmartCameraProvider>
      );
    });

    expect(mockSmartModal.mock.calls.at(-1)?.[0]).toMatchObject({
      permissionStatus: 'restricted',
    });
  });
});

function OpenerWithMode({ mode }: { mode?: CameraMode }) {
  const { openCamera } = useSmartCamera();

  useEffect(() => {
    openCamera(mode ? { mode } : undefined);
  }, [openCamera, mode]);

  return null;
}

function OpensOnce() {
  const { openCamera } = useSmartCamera();
  const hasOpened = useRef(false);

  useEffect(() => {
    if (!hasOpened.current) {
      hasOpened.current = true;
      openCamera();
    }
  }, [openCamera]);

  return null;
}

async function openWith(mode?: CameraMode) {
  await act(async () => {
    render(
      <SmartCameraProvider>
        <OpenerWithMode mode={mode} />
      </SmartCameraProvider>
    );
  });
}

describe('SmartCameraProvider camera mode', () => {
  beforeEach(() => {
    mockBarcodeModal.mockClear();
    mockSmartModal.mockClear();
    mockSettings.allInOneCamera = false;
  });

  it('opens the barcode scanner by default when the all-in-one camera is off', async () => {
    await openWith();

    expect(mockSmartModal.mock.calls.at(-1)?.[0]).toMatchObject({
      mode: 'barcode-scan',
      isAllInOne: false,
    });
  });

  it('opens the auto mode by default when the all-in-one camera is on', async () => {
    mockSettings.allInOneCamera = true;
    await openWith();

    expect(mockSmartModal.mock.calls.at(-1)?.[0]).toMatchObject({
      mode: 'auto',
      isAllInOne: true,
    });
  });

  it('keeps an explicit mode when the all-in-one camera is off', async () => {
    await openWith('ai-meal-photo');

    expect(mockSmartModal.mock.calls.at(-1)?.[0]).toMatchObject({
      mode: 'ai-meal-photo',
      isAllInOne: false,
    });
  });

  it('keeps an explicit mode when the all-in-one camera is on', async () => {
    mockSettings.allInOneCamera = true;
    await openWith('ai-label-scan');

    expect(mockSmartModal.mock.calls.at(-1)?.[0]).toMatchObject({
      mode: 'ai-label-scan',
      isAllInOne: true,
    });
  });

  it('switches to auto when the setting loads after the widget opened the camera', async () => {
    let rerender: (ui: ReactElement) => void = () => undefined;
    const tree = () => (
      <SmartCameraProvider>
        <OpensOnce />
      </SmartCameraProvider>
    );
    await act(async () => {
      ({ rerender } = render(tree()));
    });
    expect(mockSmartModal.mock.calls.at(-1)?.[0]).toMatchObject({ mode: 'barcode-scan' });

    mockSettings.allInOneCamera = true;
    await act(async () => rerender(tree()));

    expect(mockSmartModal.mock.calls.at(-1)?.[0]).toMatchObject({
      mode: 'auto',
      isAllInOne: true,
    });
  });
});

describe('SmartCameraProvider close callback', () => {
  it('tells the opener once when the camera closes', async () => {
    mockSmartModal.mockClear();
    const onClose = jest.fn();

    function OpenerWithClose() {
      const { openCamera } = useSmartCamera();

      useEffect(() => {
        openCamera({ onClose });
      }, [openCamera]);

      return null;
    }

    await act(async () => {
      render(
        <SmartCameraProvider>
          <OpenerWithClose />
        </SmartCameraProvider>
      );
    });
    const props = mockSmartModal.mock.calls.at(-1)?.[0] as { onClose: () => void };

    act(() => props.onClose());
    act(() => props.onClose());

    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
