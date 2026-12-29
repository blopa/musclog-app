import { act, renderHook } from '@testing-library/react';
import { loadAsync } from 'expo-font';
import { useDisplayFont } from 'platework/src/hooks/useDisplayFont';

import { useTheme } from '@/hooks/useTheme';
import { THEMES } from '@/theme';
import { handleError } from '@/utils/handleError';

const mockLoaded = new Set<string>();

jest.mock('expo-font', () => ({
  isLoaded: (family: string) => mockLoaded.has(family),
  loadAsync: jest.fn(),
}));
jest.mock('@/hooks/useTheme', () => ({ useTheme: jest.fn() }));
jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));

const FAMILY = 'Rubik_800ExtraBold_Italic';
const mockedTheme = jest.mocked(useTheme);
const mockedLoad = jest.mocked(loadAsync);
const mockedHandleError = jest.mocked(handleError);

describe('the display font, wired to the app', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockLoaded.clear();
    mockedTheme.mockReturnValue(THEMES['kinetic-retro']);
  });

  it('asks for no font style at all on a flat skin and never loads the face', () => {
    mockedTheme.mockReturnValue(THEMES['kinetic-depth']);
    const { result } = renderHook(() => useDisplayFont());

    expect(result.current).toEqual({});
    expect(mockedLoad).not.toHaveBeenCalled();
  });

  it('reports a font that fails to load without showing a message, and keeps the system face', async () => {
    const error = new Error('no such file');
    mockedLoad.mockRejectedValue(error);
    const { result } = renderHook(() => useDisplayFont());
    await act(async () => undefined);

    expect(mockedHandleError.mock.calls).toEqual([
      [error, 'displayFont.load', { showSnackbar: false }],
    ]);
    expect(result.current).toEqual({ fontStyle: 'italic', fontWeight: '700' });
  });

  it('loads the face with expo-font and then draws with it', async () => {
    mockedLoad.mockImplementation(async () => {
      mockLoaded.add(FAMILY);
    });
    const { result } = renderHook(() => useDisplayFont());
    await act(async () => undefined);

    expect(mockedLoad).toHaveBeenCalledTimes(1);
    expect(mockedLoad).toHaveBeenCalledWith({ [FAMILY]: expect.anything() });
    expect(result.current).toEqual({ fontFamily: FAMILY, fontStyle: 'normal' });
    expect(mockedHandleError).not.toHaveBeenCalled();
  });
});
