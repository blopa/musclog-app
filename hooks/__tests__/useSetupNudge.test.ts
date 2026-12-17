/**
 * @jest-environment jsdom
 */

import { act, renderHook, waitFor } from '@testing-library/react';
import { Subject } from 'rxjs';

import { SETTINGS } from '@/constants/settingDefinitions';
import { database } from '@/database/database-instance';
import { ActivityRepository } from '@/database/repositories/ActivityRepository';
import { SettingsService } from '@/database/services/SettingsService';
import { useNeedsSetup } from '@/hooks/useNeedsSetup';
import { useSettings } from '@/hooks/useSettings';
import { useSetupNudge } from '@/hooks/useSetupNudge';

jest.mock('@/database/database-instance', () => ({
  database: { withChangesForTables: jest.fn() },
}));
jest.mock('@/hooks/useNeedsSetup', () => ({ useNeedsSetup: jest.fn() }));
jest.mock('@/hooks/useSettings', () => ({ useSettings: jest.fn() }));
jest.mock('@/database/repositories/ActivityRepository', () => ({
  ActivityRepository: { lastActivity: jest.fn() },
}));
jest.mock('@/database/services/SettingsService', () => ({
  SettingsService: { get: jest.fn(), set: jest.fn() },
}));
jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));

const mockedUseNeedsSetup = jest.mocked(useNeedsSetup);
const mockedUseSettings = jest.mocked(useSettings);

function intuitiveEating(value: boolean) {
  mockedUseSettings.mockReturnValue({ intuitiveEatingMode: value } as never);
}
const mockedLastActivity = jest.mocked(ActivityRepository.lastActivity);
const mockedGet = jest.mocked(SettingsService.get);
const mockedSet = jest.mocked(SettingsService.set);

const finishSetup = jest.fn();

function needsSetup(value: boolean) {
  mockedUseNeedsSetup.mockReturnValue({ needsSetup: value, finishSetup } as never);
}

function activity(lastFoodAt: number | null, lastWorkoutAt: number | null) {
  mockedLastActivity.mockResolvedValue({ lastFoodAt, lastWorkoutAt } as never);
}

function mockChanges() {
  const changes = new Subject<void>();
  jest.mocked(database.withChangesForTables).mockReturnValue({
    subscribe: (observer: () => void) => changes.subscribe(observer),
  } as never);

  return changes;
}

describe('useSetupNudge', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockChanges();
    intuitiveEating(false);
    mockedGet.mockResolvedValue([] as never);
    mockedSet.mockResolvedValue(undefined as never);
  });

  it('has no trigger and does not load when setup is not needed', async () => {
    needsSetup(false);
    activity(1, 2);

    const { result } = renderHook(() => useSetupNudge(['food', 'workout']));

    expect(result.current).toBeNull();
    await act(async () => {
      await Promise.resolve();
    });
    expect(mockedLastActivity).not.toHaveBeenCalled();
    expect(result.current).toBeNull();
  });

  it('returns the food trigger after food was logged', async () => {
    needsSetup(true);
    activity(1, null);

    const { result } = renderHook(() => useSetupNudge(['food', 'workout']));

    await waitFor(() => expect(result.current?.trigger).toBe('food'));
  });

  it('returns the workout trigger after a workout was finished', async () => {
    needsSetup(true);
    activity(null, 2);

    const { result } = renderHook(() => useSetupNudge(['food', 'workout']));

    await waitFor(() => expect(result.current?.trigger).toBe('workout'));
  });

  it('skips a dismissed trigger', async () => {
    needsSetup(true);
    activity(1, 2);
    mockedGet.mockResolvedValue(['food'] as never);

    const { result } = renderHook(() => useSetupNudge(['food', 'workout']));

    await waitFor(() => expect(result.current?.trigger).toBe('workout'));
    expect(mockedGet).toHaveBeenCalledWith(SETTINGS.setupNudgesDismissed);
  });

  it('dismiss stores the previous dismissals with every tracked trigger, without duplicates', async () => {
    needsSetup(true);
    activity(1, 2);
    mockedGet.mockResolvedValue(['workout'] as never);

    const { result } = renderHook(() => useSetupNudge(['food', 'workout']));
    await waitFor(() => expect(result.current?.trigger).toBe('food'));

    act(() => result.current?.onDismiss());

    await waitFor(() =>
      expect(mockedSet).toHaveBeenCalledWith(SETTINGS.setupNudgesDismissed, ['workout', 'food'])
    );
  });

  it('shows the trigger once something is tracked while the screen is open', async () => {
    const changes = mockChanges();
    needsSetup(true);
    activity(null, null);

    const { result } = renderHook(() => useSetupNudge(['food']));
    await waitFor(() => expect(mockedLastActivity).toHaveBeenCalled());
    expect(result.current).toBeNull();

    activity(1, null);
    act(() => changes.next());

    await waitFor(() => expect(result.current?.trigger).toBe('food'));
  });

  it('returns the card props with finishSetup from useNeedsSetup and the dismiss action', async () => {
    needsSetup(true);
    activity(1, null);

    const { result } = renderHook(() => useSetupNudge(['food']));

    await waitFor(() => expect(result.current).not.toBeNull());
    expect(result.current).toEqual({
      trigger: 'food',
      onFinish: finishSetup,
      onDismiss: expect.any(Function),
    });
  });

  it('never offers the food trigger in intuitive eating mode, even when it is the most overdue', async () => {
    needsSetup(true);
    intuitiveEating(true);
    activity(1, 2);

    const { result } = renderHook(() => useSetupNudge(['food', 'workout']));

    await waitFor(() => expect(result.current?.trigger).toBe('workout'));
  });

  it('offers nothing when food is the only trigger in intuitive eating mode', async () => {
    needsSetup(true);
    intuitiveEating(true);
    activity(1, null);

    const { result } = renderHook(() => useSetupNudge(['food']));

    await act(async () => {
      await Promise.resolve();
    });
    expect(result.current).toBeNull();
  });

  it('re-picks the trigger when intuitive eating mode changes', async () => {
    needsSetup(true);
    intuitiveEating(true);
    activity(1, 2);

    const { result, rerender } = renderHook(() => useSetupNudge(['food', 'workout']));
    await waitFor(() => expect(result.current?.trigger).toBe('workout'));

    intuitiveEating(false);
    rerender();

    await waitFor(() => expect(result.current?.trigger).toBe('food'));
  });
});
