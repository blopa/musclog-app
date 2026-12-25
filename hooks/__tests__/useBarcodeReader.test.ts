/**
 * @jest-environment jsdom
 */

import { act, renderHook } from '@testing-library/react';

import { useBarcodeReader } from '@/hooks/useBarcodeReader';
import { detectBarcodes } from '@/utils/barcodeScanner';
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
  const onBarcode = jest.fn();
  const hook = renderHook(() => useBarcodeReader({ onBarcode, visible: true }));
  return { hook, onBarcode };
}

describe('useBarcodeReader optical stream detection', () => {
  it('offers the optical reader instead of handing the frame over as a barcode', () => {
    const { hook, onBarcode } = setup();

    act(() => hook.result.current.handleLiveBarcodeScanned(frame({ seq: 1 })));
    expect(onBarcode).not.toHaveBeenCalled();
    expect(hook.result.current.isOpticalStreamDetected).toBe(false);

    act(() => hook.result.current.handleLiveBarcodeScanned(frame({ seq: 2 })));
    expect(hook.result.current.isOpticalStreamDetected).toBe(true);
    expect(onBarcode).not.toHaveBeenCalled();
    expect(hook.result.current.isClaimed()).toBe(false);
  });

  it('keeps swallowing frames once dismissed, without re-offering', () => {
    const { hook, onBarcode } = setup();

    act(() => hook.result.current.handleLiveBarcodeScanned(frame({ seq: 1 })));
    act(() => hook.result.current.handleLiveBarcodeScanned(frame({ seq: 2 })));
    act(() => hook.result.current.dismissOpticalStreamHint());
    expect(hook.result.current.isOpticalStreamDetected).toBe(false);

    act(() => hook.result.current.handleLiveBarcodeScanned(frame({ seq: 3 })));
    act(() => hook.result.current.handleLiveBarcodeScanned(frame({ seq: 4 })));

    expect(hook.result.current.isOpticalStreamDetected).toBe(false);
    expect(onBarcode).not.toHaveBeenCalled();
  });

  it('still reads an ordinary barcode', () => {
    const { hook, onBarcode } = setup();

    act(() => hook.result.current.handleLiveBarcodeScanned({ data: '5901234123457' }));

    expect(onBarcode).toHaveBeenCalledWith('5901234123457', undefined);
    expect(hook.result.current.isOpticalStreamDetected).toBe(false);
  });

  it('resets the offer when the camera closes', () => {
    const onBarcode = jest.fn();
    const hook = renderHook(({ visible }) => useBarcodeReader({ onBarcode, visible }), {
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

  it('offers the optical receiver when offerOpticalReceiver is called', () => {
    const hook = renderHook(() => useBarcodeReader({ onBarcode: jest.fn(), visible: true }));
    expect(hook.result.current.isOpticalStreamDetected).toBe(false);

    act(() => hook.result.current.offerOpticalReceiver());

    expect(hook.result.current.isOpticalStreamDetected).toBe(true);
  });
});

describe('useBarcodeReader processBarcodeImage', () => {
  it('ignores live frames while a captured photo is decoding', async () => {
    let resolveDetect!: (value: string | null) => void;
    jest.mocked(detectBarcodes).mockReturnValueOnce(
      new Promise<string | null>((resolve) => {
        resolveDetect = resolve;
      })
    );
    const { hook, onBarcode } = setup();

    let pendingImage!: Promise<void>;
    act(() => {
      pendingImage = hook.result.current.processBarcodeImage('file:///photo.jpg');
    });

    expect(hook.result.current.isSearchingPhoto).toBe(true);
    expect(hook.result.current.isClaimed()).toBe(true);

    act(() => hook.result.current.handleLiveBarcodeScanned({ data: '1111111111111' }));
    expect(onBarcode).not.toHaveBeenCalled();

    await act(async () => {
      resolveDetect('2222222222222');
      await pendingImage;
    });

    expect(onBarcode).toHaveBeenCalledTimes(1);
    expect(onBarcode).toHaveBeenCalledWith('2222222222222', 'file:///photo.jpg');
  });

  it('reports a photo without a barcode through onPhotoWithoutBarcode and releases the claim', async () => {
    jest.mocked(detectBarcodes).mockResolvedValueOnce(null);
    const onBarcode = jest.fn();
    const onPhotoWithoutBarcode = jest.fn();
    const hook = renderHook(() =>
      useBarcodeReader({ onBarcode, onPhotoWithoutBarcode, visible: true })
    );

    await act(async () => {
      await hook.result.current.processBarcodeImage('file:///photo.jpg');
    });

    expect(onPhotoWithoutBarcode).toHaveBeenCalledTimes(1);
    expect(onBarcode).not.toHaveBeenCalled();
    expect(hook.result.current.isClaimed()).toBe(false);
    expect(hook.result.current.isSearchingPhoto).toBe(false);
  });
});

describe('useBarcodeReader foreign QR codes', () => {
  it('ignores a live QR code that is not an optical frame when asked to', () => {
    const onBarcode = jest.fn();
    const hook = renderHook(() =>
      useBarcodeReader({ onBarcode, visible: true, ignoresForeignQr: true })
    );

    act(() =>
      hook.result.current.handleLiveBarcodeScanned({ data: 'https://example.com', type: 'qr' })
    );
    act(() =>
      hook.result.current.handleLiveBarcodeScanned({ data: 'https://example.com', type: 'qr_code' })
    );

    expect(onBarcode).not.toHaveBeenCalled();
    expect(hook.result.current.isClaimed()).toBe(false);
  });

  it('still reads an ean13 when foreign QR codes are ignored', () => {
    const onBarcode = jest.fn();
    const hook = renderHook(() =>
      useBarcodeReader({ onBarcode, visible: true, ignoresForeignQr: true })
    );

    act(() =>
      hook.result.current.handleLiveBarcodeScanned({ data: '4006381333931', type: 'ean13' })
    );

    expect(onBarcode).toHaveBeenCalledWith('4006381333931', undefined);
  });

  it('reads a QR code as before when foreign QR codes are not ignored', () => {
    const onBarcode = jest.fn();
    const hook = renderHook(() => useBarcodeReader({ onBarcode, visible: true }));

    act(() =>
      hook.result.current.handleLiveBarcodeScanned({ data: 'https://example.com', type: 'qr' })
    );

    expect(onBarcode).toHaveBeenCalledWith('https://example.com', undefined);
  });
});

describe('useBarcodeReader acceptBarcode', () => {
  it('claims the code and hands it to onBarcode so later frames are ignored', () => {
    const { hook, onBarcode } = setup();

    act(() => hook.result.current.acceptBarcode('5901234123457'));

    expect(onBarcode).toHaveBeenCalledWith('5901234123457', undefined);
    expect(hook.result.current.isClaimed()).toBe(true);
    expect(hook.result.current.isSearchingPhoto).toBe(false);
  });

  it('refuses an empty typed barcode with a snackbar and no hand-over', () => {
    const { hook, onBarcode } = setup();

    act(() => hook.result.current.handleBarcodeTextSearchSubmit(''));

    expect(onBarcode).not.toHaveBeenCalled();
    expect(hook.result.current.isClaimed()).toBe(false);
  });
});
