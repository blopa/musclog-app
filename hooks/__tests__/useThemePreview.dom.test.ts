import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, renderHook } from '@testing-library/react';

import { WHATS_NEW_PREVIOUS_THEME_KEY } from '@/constants/whatsNew';
import { useThemeContext } from '@/context/ThemeContext';
import { SettingsService } from '@/database/services/SettingsService';
import { useThemePreview } from '@/hooks/useThemePreview';
import { handleError } from '@/utils/handleError';

jest.mock('@/context/ThemeContext', () => ({ useThemeContext: jest.fn() }));
jest.mock('@/database/services/SettingsService', () => ({
  SettingsService: { setTheme: jest.fn() },
}));
jest.mock('platework/src/transition/themeTransition', () => ({
  changeThemeAnimated: (apply: () => Promise<void>) => apply(),
}));
jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));

const context = jest.mocked(useThemeContext);
const setTheme = jest.mocked(SettingsService.setTheme);

describe('useThemePreview', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
    jest.clearAllMocks();
    setTheme.mockResolvedValue(undefined);
  });

  it.each(['system', 'kinetic-depth'] as const)('restores %s after reopening', async (previous) => {
    context.mockReturnValue({ themePreference: previous } as ReturnType<typeof useThemeContext>);
    const first = renderHook(() => useThemePreview());
    await act(async () => first.result.current.setEnabled('kinetic-retro', true));
    expect(setTheme).toHaveBeenLastCalledWith('kinetic-retro');
    first.unmount();

    context.mockReturnValue({ themePreference: 'kinetic-retro' } as ReturnType<
      typeof useThemeContext
    >);
    const reopened = renderHook(() => useThemePreview());
    await act(async () => reopened.result.current.setEnabled('kinetic-retro', false));
    expect(setTheme).toHaveBeenLastCalledWith(previous);
  });

  it.each([null, 'kinetic-retro', 'unknown'])(
    'defaults to system when remembered value is %s',
    async (stored) => {
      if (stored) {
        await AsyncStorage.setItem(WHATS_NEW_PREVIOUS_THEME_KEY, stored);
      }

      context.mockReturnValue({ themePreference: 'kinetic-retro' } as ReturnType<
        typeof useThemeContext
      >);
      const { result } = renderHook(() => useThemePreview());
      await act(async () => result.current.setEnabled('kinetic-retro', false));
      expect(setTheme).toHaveBeenLastCalledWith('system');
    }
  );

  it('reports a failed save and reflects the context preference', async () => {
    context.mockReturnValue({ themePreference: 'system' } as ReturnType<typeof useThemeContext>);
    setTheme.mockRejectedValueOnce(new Error('save failed'));
    const { result } = renderHook(() => useThemePreview());
    await act(async () => result.current.setEnabled('kinetic-retro', true));
    expect(result.current.preference).toBe('system');
    expect(result.current.saving).toBe(false);
    expect(handleError).toHaveBeenCalled();
  });
});
