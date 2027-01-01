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
  enableFastedDay: false,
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

  it('shows the toggled value instantly and writes it only after the debounce window', async () => {
    const { result } = renderHook(() => useDebouncedSettings());

    expect(result.current.enableFastedDay).toBe(false);

    act(() => result.current.handleChange('enableFastedDay', true));

    expect(result.current.enableFastedDay).toBe(true);
    expect(SettingsService.set).not.toHaveBeenCalled();

    await runDebounce(199);
    expect(SettingsService.set).not.toHaveBeenCalled();

    await runDebounce(1);
    expect(SettingsService.set).toHaveBeenCalledTimes(1);
    expect(SettingsService.set).toHaveBeenCalledWith(SETTINGS.enableFastedDay, true);
  });

  it('collapses repeated toggles of one key into a single write of the final value', async () => {
    const { result } = renderHook(() => useDebouncedSettings());

    act(() => result.current.handleChange('enableFastedDay', true));
    await runDebounce(150);
    act(() => result.current.handleChange('enableFastedDay', false));
    await runDebounce(150);
    act(() => result.current.handleChange('enableFastedDay', true));

    await runDebounce();

    expect(SettingsService.set).toHaveBeenCalledTimes(1);
    expect(SettingsService.set).toHaveBeenCalledWith(SETTINGS.enableFastedDay, true);
  });

  it('keeps a pending optimistic value when a DB update arrives for a different key', () => {
    const { rerender, result } = renderHook(() => useDebouncedSettings());

    act(() => result.current.handleChange('enableFastedDay', true));
    expect(result.current.hasPendingChanges).toBe(true);

    setSettings({ showFoodWeightUnits: true });
    act(() => rerender());

    expect(result.current.enableFastedDay).toBe(true);
    expect(result.current.showFoodWeightUnits).toBe(true);
  });

  it('lets the database win again once the pending write has settled', async () => {
    const { rerender, result } = renderHook(() => useDebouncedSettings());

    act(() => result.current.handleChange('enableFastedDay', true));
    await runDebounce();
    expect(result.current.hasPendingChanges).toBe(false);

    setSettings({ enableFastedDay: false });
    act(() => rerender());

    expect(result.current.enableFastedDay).toBe(false);
  });

  it('writes a pending change immediately on flush and does not write it twice', async () => {
    const { result } = renderHook(() => useDebouncedSettings());

    act(() => result.current.handleChange('enableFastedDay', true));

    await act(async () => {
      await result.current.flushAllPendingChanges();
    });

    expect(SettingsService.set).toHaveBeenCalledTimes(1);
    expect(SettingsService.set).toHaveBeenCalledWith(SETTINGS.enableFastedDay, true);
    expect(result.current.hasPendingChanges).toBe(false);

    await runDebounce();
    expect(SettingsService.set).toHaveBeenCalledTimes(1);
  });

  it('cancels pending timers on cleanup so no write escapes after teardown', async () => {
    const { result } = renderHook(() => useDebouncedSettings());

    act(() => result.current.handleChange('enableFastedDay', true));
    act(() => result.current.cleanup());

    await runDebounce();

    expect(SettingsService.set).not.toHaveBeenCalled();
  });

  it('reports a save failure without throwing and clears the pending flag', async () => {
    const consoleError = jest.spyOn(console, 'error').mockImplementation(() => {});
    (SettingsService.set as jest.Mock).mockRejectedValueOnce(new Error('write failed'));

    const { result } = renderHook(() => useDebouncedSettings());

    act(() => result.current.handleChange('enableFastedDay', true));
    await runDebounce();

    expect(consoleError).toHaveBeenCalled();
    expect(result.current.hasPendingChanges).toBe(false);
    expect(result.current.enableFastedDay).toBe(true);
    consoleError.mockRestore();
  });

  it('saves a units change through SettingsService.set', async () => {
    const { result } = renderHook(() => useDebouncedSettings());

    act(() => result.current.handleChange('units', 'imperial'));
    await runDebounce();

    expect(SettingsService.set).toHaveBeenCalledTimes(1);
    expect(SettingsService.set).toHaveBeenCalledWith(SETTINGS.units, 'imperial');
  });

  it('saves the prompt language and leaves the app language alone', async () => {
    const { result } = renderHook(() => useDebouncedSettings());

    act(() => result.current.handleChange('promptLanguage', 'es-ES'));
    expect(result.current.promptLanguage).toBe('es-ES');
    await act(() => result.current.flushAllPendingChanges());

    expect(SettingsService.set).toHaveBeenCalledTimes(1);
    expect(SettingsService.set).toHaveBeenCalledWith(SETTINGS.promptLanguage, 'es-ES');
    expect(SettingsService.set).not.toHaveBeenCalledWith(SETTINGS.language, expect.anything());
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

    act(() => result.current.handleChange('enableFastedDay', true));
    await act(async () => {
      jest.advanceTimersByTime(200);
    });

    // A second change arrives while the first save is still in flight.
    act(() => result.current.handleChange('enableFastedDay', false));
    expect(result.current.hasPendingChanges).toBe(true);

    // First save resolves; pending state must stay intact for the newer change.
    await act(async () => {
      resolveFirstSave();
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(result.current.hasPendingChanges).toBe(true);
    setSettings({ enableFastedDay: true });
    act(() => rerender());
    expect(result.current.enableFastedDay).toBe(false);

    // Second save completes and clears pending state.
    await runDebounce();
    expect(result.current.hasPendingChanges).toBe(false);
    expect(SettingsService.set).toHaveBeenLastCalledWith(SETTINGS.enableFastedDay, false);
  });
});
