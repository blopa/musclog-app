import { act, render } from '@testing-library/react';
import { useEffect } from 'react';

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

jest.mock('@/hooks/useSettings', () => ({
  useSettings: () => ({
    isAiConfigured: false,
    isAiMealPhotoEnabled: false,
    useOcrBeforeAi: false,
  }),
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
