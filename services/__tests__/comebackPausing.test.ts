import { ComebackService } from '@/database/services/ComebackService';
import {
  pauseComebackAndReschedule,
  resumeComebackAndReschedule,
} from '@/services/comebackPausing';
import { refreshAllNotifications } from '@/services/notificationRefresh';
import { DEFAULT_COMEBACK_STATE, type ComebackState } from '@/utils/comeback/comebackState';

jest.mock('@/database/services/ComebackService', () => ({
  ComebackService: { pause: jest.fn(), resume: jest.fn() },
}));
jest.mock('@/services/notificationRefresh', () => ({
  refreshAllNotifications: jest.fn(async () => undefined),
}));

const state: ComebackState = { ...DEFAULT_COMEBACK_STATE, status: 'active' };

describe('comeback pausing', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (ComebackService.pause as jest.Mock).mockResolvedValue(state);
    (ComebackService.resume as jest.Mock).mockResolvedValue(state);
  });

  it('refreshes notifications after pausing and returns the state', async () => {
    await expect(pauseComebackAndReschedule()).resolves.toBe(state);

    expect(ComebackService.pause).toHaveBeenCalledTimes(1);
    expect(refreshAllNotifications).toHaveBeenCalledTimes(1);
    expect((ComebackService.pause as jest.Mock).mock.invocationCallOrder[0]).toBeLessThan(
      (refreshAllNotifications as jest.Mock).mock.invocationCallOrder[0]
    );
  });

  it('refreshes notifications after resuming and returns the state', async () => {
    await expect(resumeComebackAndReschedule()).resolves.toBe(state);

    expect(ComebackService.resume).toHaveBeenCalledTimes(1);
    expect(refreshAllNotifications).toHaveBeenCalledTimes(1);
    expect((ComebackService.resume as jest.Mock).mock.invocationCallOrder[0]).toBeLessThan(
      (refreshAllNotifications as jest.Mock).mock.invocationCallOrder[0]
    );
  });

  it('does not refresh notifications when the pause fails', async () => {
    (ComebackService.pause as jest.Mock).mockRejectedValue(new Error('database'));

    await expect(pauseComebackAndReschedule()).rejects.toThrow('database');
    expect(refreshAllNotifications).not.toHaveBeenCalled();
  });
});
