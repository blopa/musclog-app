/**
 * @jest-environment jsdom
 */

import { act, renderHook } from '@testing-library/react';

import { SETTINGS } from '@/constants/settingDefinitions';
import { SettingsService } from '@/database/services/SettingsService';
import { useDebouncedSettings } from '@/hooks/useDebouncedSettings';
import { useSettings } from '@/hooks/useSettings';

jest.mock('@/hooks/useSettings', () => ({
  useSettings: jest.fn(),
}));

jest.mock('@/database/services/SettingsService', () => {
  const setters = new Map<string, jest.Mock>();
  return {
    SettingsService: new Proxy({} as Record<string, jest.Mock>, {
      get: (_target, property: string) => {
        if (!setters.has(property)) {
          setters.set(property, jest.fn().mockResolvedValue(undefined));
        }
        return setters.get(property);
      },
    }),
  };
});

const mockUseSettings = useSettings as jest.Mock;

const baseSettings = {
  isLoading: false,
  showDailyMoodPrompt: false,
  showWeightPrediction: false,
  showDietBalance: true,
  showTrainingBalance: true,
  useOcrBeforeAi: false,
  aiImageQuality: 'medium',
  aiMealCameraFlow: 'detailed',
  promptLanguage: 'en-US',
};

const setSettings = (overrides: Record<string, unknown> = {}) => {
  mockUseSettings.mockReturnValue({ ...baseSettings, ...overrides });
};

const runDebounce = async (ms = 200) => {
  await act(async () => {
    jest.advanceTimersByTime(ms);
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();
  });
};

describe('useDebouncedSettings', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.useFakeTimers();
    setSettings();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('writes the diagnostics switch at once instead of waiting for the debounce window', async () => {
    setSettings({ anonymousBugReport: true });
    const { result } = renderHook(() => useDebouncedSettings(500));

    act(() => result.current.handleChange('anonymousBugReport', false));
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(result.current.anonymousBugReport).toBe(false);
    expect(SettingsService.setAnonymousBugReport).toHaveBeenCalledTimes(1);
    expect(SettingsService.setAnonymousBugReport).toHaveBeenCalledWith(false);
    expect(result.current.hasPendingChanges).toBe(false);
  });

  it('shows the toggled value instantly and writes it only after the debounce window', async () => {
    const { result } = renderHook(() => useDebouncedSettings());

    expect(result.current.showDailyMoodPrompt).toBe(false);

    act(() => result.current.handleChange('showDailyMoodPrompt', true));

    expect(result.current.showDailyMoodPrompt).toBe(true);
    expect(SettingsService.set).not.toHaveBeenCalled();

    await runDebounce(199);
    expect(SettingsService.set).not.toHaveBeenCalled();

    await runDebounce(1);
    expect(SettingsService.set).toHaveBeenCalledTimes(1);
    expect(SettingsService.set).toHaveBeenCalledWith(SETTINGS.showDailyMoodPrompt, true);
  });

  it('collapses repeated toggles of one key into a single write of the final value', async () => {
    const { result } = renderHook(() => useDebouncedSettings());

    act(() => result.current.handleChange('showDailyMoodPrompt', true));
    await runDebounce(150);
    act(() => result.current.handleChange('showDailyMoodPrompt', false));
    await runDebounce(150);
    act(() => result.current.handleChange('showDailyMoodPrompt', true));

    await runDebounce();

    expect(SettingsService.set).toHaveBeenCalledTimes(1);
    expect(SettingsService.set).toHaveBeenCalledWith(SETTINGS.showDailyMoodPrompt, true);
  });

  it('keeps a pending optimistic value when a DB update arrives for a different key', () => {
    const { rerender, result } = renderHook(() => useDebouncedSettings());

    act(() => result.current.handleChange('showDailyMoodPrompt', true));
    expect(result.current.hasPendingChanges).toBe(true);

    setSettings({ showWeightPrediction: true });
    act(() => rerender());

    expect(result.current.showDailyMoodPrompt).toBe(true);
    expect(result.current.showWeightPrediction).toBe(true);
  });

  it('lets the database win again once the pending write has settled', async () => {
    const { rerender, result } = renderHook(() => useDebouncedSettings());

    act(() => result.current.handleChange('showDailyMoodPrompt', true));
    await runDebounce();
    expect(result.current.hasPendingChanges).toBe(false);

    setSettings({ showDailyMoodPrompt: false });
    act(() => rerender());

    expect(result.current.showDailyMoodPrompt).toBe(false);
  });

  it('writes a pending change immediately on flush and does not write it twice', async () => {
    const { result } = renderHook(() => useDebouncedSettings());

    act(() => result.current.handleChange('showDailyMoodPrompt', true));

    await act(async () => {
      await result.current.flushAllPendingChanges();
    });

    expect(SettingsService.set).toHaveBeenCalledTimes(1);
    expect(SettingsService.set).toHaveBeenCalledWith(SETTINGS.showDailyMoodPrompt, true);
    expect(result.current.hasPendingChanges).toBe(false);

    await runDebounce();
    expect(SettingsService.set).toHaveBeenCalledTimes(1);
  });

  it('cancels pending timers on cleanup so no write escapes after teardown', async () => {
    const { result } = renderHook(() => useDebouncedSettings());

    act(() => result.current.handleChange('showDailyMoodPrompt', true));
    act(() => result.current.cleanup());

    await runDebounce();

    expect(SettingsService.set).not.toHaveBeenCalled();
  });

  it('reports a save failure without throwing and clears the pending flag', async () => {
    const consoleError = jest.spyOn(console, 'error').mockImplementation(() => {});
    (SettingsService.set as jest.Mock).mockRejectedValueOnce(new Error('write failed'));

    const { result } = renderHook(() => useDebouncedSettings());

    act(() => result.current.handleChange('showDailyMoodPrompt', true));
    await runDebounce();

    expect(consoleError).toHaveBeenCalled();
    expect(result.current.hasPendingChanges).toBe(false);
    expect(result.current.showDailyMoodPrompt).toBe(true);
    consoleError.mockRestore();
  });

  it('keeps the crash reporting side effect on the bespoke setter', async () => {
    const { result } = renderHook(() => useDebouncedSettings());

    act(() => result.current.handleChange('anonymousBugReport', false));
    await runDebounce();

    expect(SettingsService.setAnonymousBugReport).toHaveBeenCalledWith(false);
    expect(SettingsService.set).not.toHaveBeenCalled();
  });

  it('saves the prompt language and leaves the app language alone', async () => {
    const { result } = renderHook(() => useDebouncedSettings());

    act(() => result.current.handleChange('promptLanguage', 'es-ES'));
    expect(result.current.promptLanguage).toBe('es-ES');
    await act(() => result.current.flushAllPendingChanges());

    expect(SettingsService.set).toHaveBeenCalledTimes(1);
    expect(SettingsService.set).toHaveBeenCalledWith(SETTINGS.promptLanguage, 'es-ES');
    expect(SettingsService.setLanguage).not.toHaveBeenCalled();
  });

  it('debounces and flushes aiImageQuality and aiMealCameraFlow through SettingsService.set', async () => {
    const { result } = renderHook(() => useDebouncedSettings());

    act(() => {
      result.current.handleChange('aiImageQuality', 'high');
      result.current.handleChange('aiMealCameraFlow', 'quick');
    });

    expect(result.current.aiImageQuality).toBe('high');
    expect(result.current.aiMealCameraFlow).toBe('quick');
    expect(SettingsService.set).not.toHaveBeenCalled();

    await act(async () => {
      await result.current.flushAllPendingChanges();
    });

    expect(SettingsService.set).toHaveBeenCalledWith(SETTINGS.aiImageQuality, 'high');
    expect(SettingsService.set).toHaveBeenCalledWith(SETTINGS.aiMealCameraFlow, 'quick');
    expect(result.current.hasPendingChanges).toBe(false);
  });

  it('keeps the generic handler identity stable across re-renders', () => {
    const { rerender, result } = renderHook(() => useDebouncedSettings());
    const before = result.current.handleChange;
    setSettings({ units: 'imperial' });
    act(() => rerender());
    expect(result.current.handleChange).toBe(before);
  });

  it('does not clear pendingKeys when an older save settles after a newer change', async () => {
    let resolveFirstSave!: () => void;
    (SettingsService.set as jest.Mock).mockImplementationOnce(
      () =>
        new Promise<void>((resolve) => {
          resolveFirstSave = resolve;
        })
    );

    const { rerender, result } = renderHook(() => useDebouncedSettings());

    act(() => result.current.handleChange('showDailyMoodPrompt', true));
    await act(async () => {
      jest.advanceTimersByTime(200);
    });

    // A second change arrives while the first save is still in flight.
    act(() => result.current.handleChange('showDailyMoodPrompt', false));
    expect(result.current.hasPendingChanges).toBe(true);

    // First save resolves; pending state must stay intact for the newer change.
    await act(async () => {
      resolveFirstSave();
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(result.current.hasPendingChanges).toBe(true);
    setSettings({ showDailyMoodPrompt: true });
    act(() => rerender());
    expect(result.current.showDailyMoodPrompt).toBe(false);

    // Second save completes and clears pending state.
    await runDebounce();
    expect(result.current.hasPendingChanges).toBe(false);
    expect(SettingsService.set).toHaveBeenLastCalledWith(SETTINGS.showDailyMoodPrompt, false);
  });
});
