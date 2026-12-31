import { act, renderHook } from '@testing-library/react';

import { useCloudLink } from '@/hooks/useCloudLink';
import { connectPhone, signInToCloud } from '@/services/cloud/cloudAccount';
import { CloudError } from '@/services/cloud/cloudClient';

jest.mock('@/services/cloud/cloudAccount', () => ({
  connectPhone: jest.fn(),
  signInToCloud: jest.fn(),
}));
jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));

const mockSignIn = jest.mocked(signInToCloud);
const mockConnect = jest.mocked(connectPhone);
const SIGNED_IN = { code: 'code', verifier: 'verifier' };
const PHONES = [
  {
    id: 'old-phone',
    label: 'Pixel 6',
    last_seen_day: '2026-12-01',
    is_this_phone: false,
    writes_health: false,
  },
];

describe('useCloudLink', () => {
  beforeEach(() => {
    jest.resetAllMocks();
    mockSignIn.mockResolvedValue(SIGNED_IN);
    mockConnect.mockResolvedValue({} as never);
  });

  it('connects the signed in phone and ends idle', async () => {
    const { result } = renderHook(() => useCloudLink());

    await act(() => result.current.start());

    expect(mockConnect).toHaveBeenCalledWith(SIGNED_IN, undefined);
    expect(result.current.step).toEqual({ name: 'idle' });
    expect(result.current.failure).toBeNull();
  });

  it('ends idle without a failure when the person cancels the browser', async () => {
    mockSignIn.mockResolvedValue(null);
    const { result } = renderHook(() => useCloudLink());

    await act(() => result.current.start());

    expect(mockConnect).not.toHaveBeenCalled();
    expect(result.current.step).toEqual({ name: 'idle' });
    expect(result.current.failure).toBeNull();
  });

  it('asks which phone to replace at the device limit and connects with that choice', async () => {
    mockConnect.mockRejectedValueOnce(new CloudError('device_limit', PHONES));
    const { result } = renderHook(() => useCloudLink());

    await act(() => result.current.start());

    expect(result.current.step).toEqual({
      name: 'choosingPhone',
      signedIn: SIGNED_IN,
      phones: PHONES,
    });
    expect(result.current.failure).toBeNull();

    await act(() => result.current.connect(SIGNED_IN, 'old-phone'));

    expect(mockConnect).toHaveBeenLastCalledWith(SIGNED_IN, 'old-phone');
    expect(result.current.step).toEqual({ name: 'idle' });
  });

  it('keeps the provider of an account that already exists', async () => {
    mockSignIn.mockRejectedValue(new CloudError('account_exists', [], 'apple'));
    const { result } = renderHook(() => useCloudLink());

    await act(() => result.current.start());

    expect(result.current.failure).toMatchObject({
      failure: 'account_exists',
      provider: 'apple',
    });
    expect(result.current.step).toEqual({ name: 'idle' });
  });

  it('clears an earlier failure when starting again', async () => {
    mockSignIn.mockRejectedValueOnce(new CloudError('offline'));
    const { result } = renderHook(() => useCloudLink());

    await act(() => result.current.start());

    expect(result.current.failure?.failure).toBe('offline');

    await act(() => result.current.start());

    expect(result.current.failure).toBeNull();
  });
});
