/**
 * @jest-environment jsdom
 */

import { act, renderHook } from '@testing-library/react';

import { detectBarcodes } from '@/utils/barcodeScanner';
import { useBarcodeScanner } from '@/hooks/useBarcodeScanner';
import { base44Encode } from '@/utils/optical/base44';
import { type FrameHeader, packFrame } from '@/utils/optical/frameProtocol';

jest.mock('expo-haptics', () => ({
  ImpactFeedbackStyle: { Medium: 'medium' },
  AndroidHaptics: { Context_Click: 'context-click' },
  impactAsync: jest.fn().mockResolvedValue(undefined),
  performAndroidHapticsAsync: jest.fn().mockResolvedValue(undefined),
}));

jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

jest.mock('@/utils/barcodeScanner', () => ({ detectBarcodes: jest.fn() }));
jest.mock('@/utils/snackbarService', () => ({ showSnackbar: jest.fn() }));

const BLOCK_LEN = 8;

const frame = (overrides: Partial<FrameHeader> = {}): { data: string } => {
  const header: FrameHeader = {
    blockLen: BLOCK_LEN,
    k: 4,
    payloadFnv: 0x1234_5678,
    seq: 0,
    sessionId: 0xabcd,
    totalLen: 32,
    ...overrides,
  };
  return { data: base44Encode(packFrame(header, new Uint8Array(BLOCK_LEN).fill(3))) };
};

function setup() {
  const onBarcodeScanned = jest.fn();
  const onClose = jest.fn();
  const hook = renderHook(() => useBarcodeScanner({ onBarcodeScanned, onClose, visible: true }));
  return { hook, onBarcodeScanned, onClose };
}

describe('useBarcodeScanner optical stream detection', () => {
  it('offers the optical reader instead of looking the frame up as a product', () => {
    const { hook, onBarcodeScanned, onClose } = setup();

    act(() => hook.result.current.handleLiveBarcodeScanned(frame({ seq: 1 })));
    expect(onBarcodeScanned).not.toHaveBeenCalled();
    expect(hook.result.current.isOpticalStreamDetected).toBe(false);

    act(() => hook.result.current.handleLiveBarcodeScanned(frame({ seq: 2 })));
    expect(hook.result.current.isOpticalStreamDetected).toBe(true);
    expect(onBarcodeScanned).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
    expect(hook.result.current.isSearchingBarcodeRef.current).toBe(false);
  });

  it('keeps swallowing frames once dismissed, without re-offering', () => {
    const { hook, onBarcodeScanned } = setup();

    act(() => hook.result.current.handleLiveBarcodeScanned(frame({ seq: 1 })));
    act(() => hook.result.current.handleLiveBarcodeScanned(frame({ seq: 2 })));
    act(() => hook.result.current.dismissOpticalStreamHint());
    expect(hook.result.current.isOpticalStreamDetected).toBe(false);

    act(() => hook.result.current.handleLiveBarcodeScanned(frame({ seq: 3 })));
    act(() => hook.result.current.handleLiveBarcodeScanned(frame({ seq: 4 })));

    expect(hook.result.current.isOpticalStreamDetected).toBe(false);
    expect(onBarcodeScanned).not.toHaveBeenCalled();
  });

  it('still scans an ordinary barcode', () => {
    const { hook, onBarcodeScanned, onClose } = setup();

    act(() => hook.result.current.handleLiveBarcodeScanned({ data: '5901234123457' }));

    expect(onBarcodeScanned).toHaveBeenCalledWith('5901234123457');
    expect(onClose).toHaveBeenCalled();
    expect(hook.result.current.isOpticalStreamDetected).toBe(false);
  });

  it('resets the offer when the camera closes', () => {
    const onClose = jest.fn();
    const hook = renderHook(({ visible }) => useBarcodeScanner({ onClose, visible }), {
      initialProps: { visible: true },
    });

    act(() => hook.result.current.handleLiveBarcodeScanned(frame({ seq: 1 })));
    act(() => hook.result.current.handleLiveBarcodeScanned(frame({ seq: 2 })));
    expect(hook.result.current.isOpticalStreamDetected).toBe(true);

    hook.rerender({ visible: false });
    expect(hook.result.current.isOpticalStreamDetected).toBe(false);

    hook.rerender({ visible: true });
    act(() => hook.result.current.handleLiveBarcodeScanned(frame({ seq: 3 })));
    act(() => hook.result.current.handleLiveBarcodeScanned(frame({ seq: 4 })));
    expect(hook.result.current.isOpticalStreamDetected).toBe(true);
  });

  it('ignores live frames while processBarcodeImage is decoding a captured photo', async () => {
    let resolveDetect!: (value: string | null) => void;
    jest.mocked(detectBarcodes).mockReturnValueOnce(
      new Promise<string | null>((resolve) => {
        resolveDetect = resolve;
      })
    );
    const { hook, onBarcodeScanned, onClose } = setup();

    let pendingImage!: Promise<void>;
    act(() => {
      pendingImage = hook.result.current.processBarcodeImage('file:///photo.jpg');
    });

    expect(hook.result.current.isSearchingBarcodeRef.current).toBe(true);

    act(() => hook.result.current.handleLiveBarcodeScanned({ data: '1111111111111' }));
    expect(onBarcodeScanned).not.toHaveBeenCalled();

    await act(async () => {
      resolveDetect('2222222222222');
      await pendingImage;
    });

    expect(onBarcodeScanned).toHaveBeenCalledTimes(1);
    expect(onBarcodeScanned).toHaveBeenCalledWith('2222222222222');
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

describe('useBarcodeScanner foreign QR codes', () => {
  it('ignores a live QR code that is not an optical frame when asked to', () => {
    const onBarcodeScanned = jest.fn();
    const onClose = jest.fn();
    const hook = renderHook(() =>
      useBarcodeScanner({ onBarcodeScanned, onClose, visible: true, ignoresForeignQr: true })
    );

    act(() =>
      hook.result.current.handleLiveBarcodeScanned({ data: 'https://example.com', type: 'qr' })
    );
    act(() =>
      hook.result.current.handleLiveBarcodeScanned({ data: 'https://example.com', type: 'qr_code' })
    );

    expect(onBarcodeScanned).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
    expect(hook.result.current.isSearchingBarcodeRef.current).toBe(false);
  });

  it('still looks up an ean13 when foreign QR codes are ignored', () => {
    const onBarcodeScanned = jest.fn();
    const hook = renderHook(() =>
      useBarcodeScanner({
        onBarcodeScanned,
        onClose: jest.fn(),
        visible: true,
        ignoresForeignQr: true,
      })
    );

    act(() =>
      hook.result.current.handleLiveBarcodeScanned({ data: '4006381333931', type: 'ean13' })
    );

    expect(onBarcodeScanned).toHaveBeenCalledWith('4006381333931');
  });

  it('looks up a QR code as before when foreign QR codes are not ignored', () => {
    const onBarcodeScanned = jest.fn();
    const hook = renderHook(() =>
      useBarcodeScanner({ onBarcodeScanned, onClose: jest.fn(), visible: true })
    );

    act(() =>
      hook.result.current.handleLiveBarcodeScanned({ data: 'https://example.com', type: 'qr' })
    );

    expect(onBarcodeScanned).toHaveBeenCalledWith('https://example.com');
  });
});

describe('useBarcodeScanner lookUpBarcode', () => {
  it('hands the code to onBarcodeScanned and closes when a callback is given', () => {
    const onBarcodeScanned = jest.fn();
    const onClose = jest.fn();
    const hook = renderHook(() => useBarcodeScanner({ onBarcodeScanned, onClose, visible: true }));

    act(() => hook.result.current.lookUpBarcode('5901234123457'));

    expect(onBarcodeScanned).toHaveBeenCalledWith('5901234123457');
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(hook.result.current.isSearchingBarcode).toBe(false);
    expect(hook.result.current.detectedBarcode).toBeNull();
  });

  it('starts the food lookup in place when no callback is given', () => {
    const onClose = jest.fn();
    const hook = renderHook(() => useBarcodeScanner({ onClose, visible: true }));

    act(() => hook.result.current.lookUpBarcode('5901234123457'));

    expect(onClose).not.toHaveBeenCalled();
    expect(hook.result.current.isSearchingBarcode).toBe(true);
    expect(hook.result.current.detectedBarcode).toBe('5901234123457');
    expect(hook.result.current.isSearchingBarcodeRef.current).toBe(true);
  });
});

describe('useBarcodeScanner processBarcodeImage', () => {
  it('looks up a barcode found in a photo through onLookUp', async () => {
    jest.mocked(detectBarcodes).mockResolvedValueOnce('5901234123457');
    const onLookUp = jest.fn();
    const onClose = jest.fn();
    const hook = renderHook(() => useBarcodeScanner({ onClose, onLookUp, visible: true }));

    await act(async () => {
      await hook.result.current.processBarcodeImage('file:///photo.jpg');
    });

    expect(onLookUp).toHaveBeenCalledTimes(1);
    expect(hook.result.current.detectedBarcode).toBe('5901234123457');
  });
});

describe('useBarcodeScanner reportNotFound', () => {
  it('keeps the barcode and photo of the missing product and closes its lookup', async () => {
    jest.mocked(detectBarcodes).mockResolvedValueOnce('5901234123457');
    const hook = renderHook(() => useBarcodeScanner({ onClose: jest.fn(), visible: true }));
    await act(async () => {
      await hook.result.current.processBarcodeImage('file:///photo.jpg');
    });

    act(() => hook.result.current.reportNotFound(false));

    expect(hook.result.current.missingProduct).toEqual({
      barcode: '5901234123457',
      photoUri: 'file:///photo.jpg',
      lookupFailed: false,
    });
    expect(hook.result.current.detectedBarcode).toBeNull();
    expect(hook.result.current.isSearchingBarcodeRef.current).toBe(false);

    act(() => hook.result.current.handleFoodNotFoundClose());

    expect(hook.result.current.missingProduct).toBeNull();
  });
});

describe('useBarcodeScanner retryLookUp', () => {
  it('starts the lookup of the missing barcode again', () => {
    const hook = renderHook(() => useBarcodeScanner({ onClose: jest.fn(), visible: true }));
    act(() => hook.result.current.lookUpBarcode('5901234123457'));
    act(() => hook.result.current.reportNotFound(true));

    act(() => hook.result.current.retryLookUp());

    expect(hook.result.current.missingProduct).toBeNull();
    expect(hook.result.current.detectedBarcode).toBe('5901234123457');
    expect(hook.result.current.isSearchingBarcode).toBe(true);
  });
});

describe('useBarcodeScanner optical offer', () => {
  it('sets isOpticalStreamDetected when offerOpticalReceiver is called', () => {
    const hook = renderHook(() => useBarcodeScanner({ onClose: jest.fn(), visible: true }));
    expect(hook.result.current.isOpticalStreamDetected).toBe(false);

    act(() => hook.result.current.offerOpticalReceiver());

    expect(hook.result.current.isOpticalStreamDetected).toBe(true);
  });
});
