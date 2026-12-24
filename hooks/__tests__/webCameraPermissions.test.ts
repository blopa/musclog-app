import { act, renderHook } from '@testing-library/react';

import { useCameraPermissions } from '@/utils/webCameraPermissions';

const mockGetUserMedia = jest.fn();

function failWith(name: string) {
  const error = new Error(name);
  error.name = name;
  mockGetUserMedia.mockRejectedValueOnce(error);
}

describe('useCameraPermissions requestPermission', () => {
  const originalMediaDevices = navigator.mediaDevices;

  beforeEach(() => {
    mockGetUserMedia.mockReset();
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: { getUserMedia: mockGetUserMedia },
    });
  });

  afterAll(() => {
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: originalMediaDevices,
    });
  });

  it('reports a missing camera as restricted', async () => {
    failWith('NotFoundError');
    const { result } = renderHook(() => useCameraPermissions());

    let response;
    await act(async () => {
      response = await result.current[1]();
    });

    expect(response).toEqual({
      granted: false,
      status: 'restricted',
      canAskAgain: false,
      expires: 'never',
    });
  });

  it('reports DevicesNotFoundError as restricted too', async () => {
    failWith('DevicesNotFoundError');
    const { result } = renderHook(() => useCameraPermissions());

    let response;
    await act(async () => {
      response = await result.current[1]();
    });

    expect(response).toMatchObject({ granted: false, status: 'restricted' });
  });

  it('keeps a refused permission as denied', async () => {
    failWith('NotAllowedError');
    const { result } = renderHook(() => useCameraPermissions());

    let response;
    await act(async () => {
      response = await result.current[1]();
    });

    expect(response).toMatchObject({ granted: false, status: 'denied', canAskAgain: true });
  });

  it('keeps the same answer object when refused again, so asking on change stops', async () => {
    failWith('NotAllowedError');
    failWith('NotAllowedError');
    const { result } = renderHook(() => useCameraPermissions());

    await act(async () => {
      await result.current[1]();
    });
    const first = result.current[0];

    await act(async () => {
      await result.current[1]();
    });

    expect(result.current[0]).toBe(first);
  });

  it('reports restricted when the browser has no media devices', async () => {
    Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: undefined });
    const { result } = renderHook(() => useCameraPermissions());

    let response;
    await act(async () => {
      response = await result.current[1]();
    });

    expect(response).toMatchObject({ granted: false, status: 'restricted' });
  });
});
