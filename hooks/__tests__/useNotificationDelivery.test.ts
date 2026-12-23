/**
 * @jest-environment jsdom
 */
import { act, renderHook, waitFor } from '@testing-library/react';

import { useNotificationDelivery } from '@/hooks/useNotificationDelivery';
import { NotificationService } from '@/services/NotificationService';

jest.mock('@/services/NotificationService', () => ({
  NotificationService: {
    getDeliveryStatus: jest.fn(),
    needsExactAlarmAccess: jest.fn(),
    requestPermissions: jest.fn(),
    requestRestAlertAccess: jest.fn(),
  },
}));

const service = jest.mocked(NotificationService);

describe('useNotificationDelivery', () => {
  let granted = false;

  beforeEach(() => {
    jest.clearAllMocks();
    granted = false;
    service.getDeliveryStatus.mockImplementation(async () => ({
      permission: (granted ? 'granted' : 'denied') as never,
      pending: 0,
    }));
    service.needsExactAlarmAccess.mockResolvedValue(false);
    service.requestPermissions.mockImplementation(async () => {
      granted = true;
      return true;
    });
    service.requestRestAlertAccess.mockResolvedValue(true);
  });

  it('shows the new permission as soon as it is granted', async () => {
    const { result } = renderHook(() => useNotificationDelivery(true));
    await waitFor(() => expect(result.current.delivery?.permission).toBe('denied'));

    await act(() => result.current.requestAccess({ onTime: false }));

    await waitFor(() => expect(result.current.delivery?.permission).toBe('granted'));
    expect(service.requestRestAlertAccess).not.toHaveBeenCalled();
  });

  it('asks for on-time alerts only for alerts that need them', async () => {
    service.needsExactAlarmAccess.mockResolvedValue(true);
    const { result } = renderHook(() => useNotificationDelivery(true));
    await waitFor(() => expect(result.current.needsExactAlarms).toBe(true));

    await act(() => result.current.requestAccess({ onTime: true }));

    expect(service.requestRestAlertAccess).toHaveBeenCalledTimes(1);
  });

  it('reads nothing while hidden', () => {
    renderHook(() => useNotificationDelivery(false));

    expect(service.getDeliveryStatus).not.toHaveBeenCalled();
  });
});
