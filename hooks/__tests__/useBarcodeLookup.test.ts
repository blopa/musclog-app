/**
 * @jest-environment jsdom
 */

import { act, renderHook } from '@testing-library/react';

import { useBarcodeLookup } from '@/hooks/useBarcodeLookup';
import { detectBarcodes } from '@/utils/barcodeScanner';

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

describe('useBarcodeLookup lookUpBarcode', () => {
  it('starts the food lookup and marks the barcode as detected', () => {
    const onLookUp = jest.fn();
    const hook = renderHook(() => useBarcodeLookup({ onLookUp, visible: true }));

    act(() => hook.result.current.lookUpBarcode('5901234123457'));

    expect(onLookUp).toHaveBeenCalledTimes(1);
    expect(hook.result.current.isSearchingBarcode).toBe(true);
    expect(hook.result.current.detectedBarcode).toBe('5901234123457');
    expect(hook.result.current.isClaimed()).toBe(true);
  });
});

describe('useBarcodeLookup processBarcodeImage', () => {
  it('looks up a barcode found in a photo through onLookUp', async () => {
    jest.mocked(detectBarcodes).mockResolvedValueOnce('5901234123457');
    const onLookUp = jest.fn();
    const hook = renderHook(() => useBarcodeLookup({ onLookUp, visible: true }));

    await act(async () => {
      await hook.result.current.processBarcodeImage('file:///photo.jpg');
    });

    expect(onLookUp).toHaveBeenCalledTimes(1);
    expect(hook.result.current.detectedBarcode).toBe('5901234123457');
  });

  it('reports a photo with no barcode as noBarcodeInPhoto', async () => {
    jest.mocked(detectBarcodes).mockResolvedValueOnce(null);
    const onLookUp = jest.fn();
    const hook = renderHook(() => useBarcodeLookup({ onLookUp, visible: true }));

    await act(async () => {
      await hook.result.current.processBarcodeImage('file:///photo.jpg');
    });

    expect(onLookUp).not.toHaveBeenCalled();
    expect(hook.result.current.missingProduct).toEqual({ kind: 'noBarcodeInPhoto' });
    expect(hook.result.current.detectedBarcode).toBeNull();
    expect(hook.result.current.isSearchingBarcode).toBe(false);
  });
});

describe('useBarcodeLookup reportNotFound', () => {
  it('keeps the barcode and photo of the missing product and closes its lookup', async () => {
    jest.mocked(detectBarcodes).mockResolvedValueOnce('5901234123457');
    const hook = renderHook(() => useBarcodeLookup({ visible: true }));
    await act(async () => {
      await hook.result.current.processBarcodeImage('file:///photo.jpg');
    });

    act(() => hook.result.current.reportNotFound('notFound'));

    expect(hook.result.current.missingProduct).toEqual({
      kind: 'notFound',
      barcode: '5901234123457',
      photoUri: 'file:///photo.jpg',
    });
    expect(hook.result.current.detectedBarcode).toBeNull();
    expect(hook.result.current.isClaimed()).toBe(false);
  });

  it('reports a failed lookup as lookupFailed', () => {
    const hook = renderHook(() => useBarcodeLookup({ visible: true }));
    act(() => hook.result.current.lookUpBarcode('5901234123457'));

    act(() => hook.result.current.reportNotFound('lookupFailed'));

    expect(hook.result.current.missingProduct).toEqual({
      kind: 'lookupFailed',
      barcode: '5901234123457',
      photoUri: undefined,
    });
  });
});

describe('useBarcodeLookup retryLookUp', () => {
  it('starts the lookup of the missing barcode again', () => {
    const hook = renderHook(() => useBarcodeLookup({ visible: true }));
    act(() => hook.result.current.lookUpBarcode('5901234123457'));
    act(() => hook.result.current.reportNotFound('lookupFailed'));

    act(() => hook.result.current.retryLookUp());

    expect(hook.result.current.missingProduct).toBeNull();
    expect(hook.result.current.detectedBarcode).toBe('5901234123457');
    expect(hook.result.current.isSearchingBarcode).toBe(true);
  });
});

describe('useBarcodeLookup handleBarcodeLookupComplete', () => {
  it('ends the search but keeps the detected barcode', () => {
    const hook = renderHook(() => useBarcodeLookup({ visible: true }));
    act(() => hook.result.current.lookUpBarcode('5901234123457'));
    expect(hook.result.current.isSearchingBarcode).toBe(true);

    act(() => hook.result.current.handleBarcodeLookupComplete());

    expect(hook.result.current.isSearchingBarcode).toBe(false);
    expect(hook.result.current.detectedBarcode).toBe('5901234123457');
  });
});

describe('useBarcodeLookup closeProduct', () => {
  it('releases the claim, clears the product and missing product, and bumps cameraResumeKey', () => {
    const hook = renderHook(() => useBarcodeLookup({ visible: true }));
    act(() => hook.result.current.lookUpBarcode('5901234123457'));
    act(() => hook.result.current.reportNotFound('notFound'));
    expect(hook.result.current.cameraResumeKey).toBe(0);

    act(() => hook.result.current.closeProduct());

    expect(hook.result.current.missingProduct).toBeNull();
    expect(hook.result.current.detectedBarcode).toBeNull();
    expect(hook.result.current.isClaimed()).toBe(false);
    expect(hook.result.current.cameraResumeKey).toBe(1);
  });
});

describe('useBarcodeLookup reset', () => {
  it('clears the product and missing product when visible goes false', () => {
    const hook = renderHook(({ visible }) => useBarcodeLookup({ visible }), {
      initialProps: { visible: true },
    });
    act(() => hook.result.current.lookUpBarcode('5901234123457'));
    act(() => hook.result.current.reportNotFound('notFound'));

    hook.rerender({ visible: false });

    expect(hook.result.current.missingProduct).toBeNull();
    expect(hook.result.current.detectedBarcode).toBeNull();
  });
});
