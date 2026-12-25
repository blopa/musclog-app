import { act, render } from '@testing-library/react';
import type { ReactNode } from 'react';

import { BarcodeCameraModal } from '@/components/modals/BarcodeCameraModal';

function mockNull() {
  return null;
}

let mockScan: (code: { data: string; type?: string }) => void;

jest.mock('@/utils/sentry', () => ({ reportMessage: jest.fn() }));
jest.mock('@/utils/snackbarService', () => ({ showSnackbar: jest.fn() }));
jest.mock('@/utils/barcodeScanner', () => ({ detectBarcodes: jest.fn() }));
jest.mock('@/utils/feedbackHaptics', () => ({ mediumImpactHaptic: jest.fn() }));
jest.mock('@/hooks/useKeepScreenAwake', () => ({ useKeepScreenAwake: jest.fn() }));
jest.mock('@/hooks/useCameraCaptureFlow', () => ({ useCameraCaptureFlow: () => ({}) }));
jest.mock('react-i18next', () => {
  const value = { t: (key: string) => key };
  return { useTranslation: () => value };
});
jest.mock('@/components/CameraView', () => ({
  CameraView: ({ onBarcodeScanned }: { onBarcodeScanned: typeof mockScan }) => {
    mockScan = onBarcodeScanned;
    return null;
  },
}));
jest.mock('@/components/SmartCameraActions', () => ({}));
jest.mock('@/components/modals/SmartCameraShell', () => ({
  SmartCameraShell: ({ cameraSlot }: { cameraSlot: ReactNode }) => cameraSlot,
}));
jest.mock('@/components/modals/useOpticalStreamOffer', () => ({
  useOpticalStreamOffer: () => ({ isReceiveVisible: false }),
}));
jest.mock('@/components/modals/BarcodeTextSearchSheet', () => ({
  BarcodeTextSearchSheet: mockNull,
}));

describe('BarcodeCameraModal', () => {
  it('hands the first scanned code over, then closes', () => {
    const calls: string[] = [];

    render(
      <BarcodeCameraModal
        visible
        onClose={() => calls.push('close')}
        onBarcodeScanned={(data) => calls.push(`scanned ${data}`)}
        permissionGranted
        onRequestPermission={jest.fn()}
      />
    );

    act(() => {
      mockScan({ data: '3017620425035', type: 'ean13' });
      mockScan({ data: '3017620425035', type: 'ean13' });
    });

    expect(calls).toEqual(['scanned 3017620425035', 'close']);
  });
});
