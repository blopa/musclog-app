import * as Clipboard from 'expo-clipboard';
import { renderHook } from '@testing-library/react';

import { useCopyText } from '@/hooks/useCopyText';
import { systemConfirmsCopy } from '@/utils/clipboardFeedback';

const mockShowSnackbar = jest.fn();
jest.mock('@/context/SnackbarContext', () => ({
  useSnackbar: () => ({ showSnackbar: mockShowSnackbar }),
}));
jest.mock('expo-clipboard', () => ({ setStringAsync: jest.fn() }));
jest.mock('@/utils/clipboardFeedback', () => ({ systemConfirmsCopy: jest.fn() }));

const mockSet = Clipboard.setStringAsync as jest.Mock;
const mockSystemConfirms = systemConfirmsCopy as jest.Mock;

beforeEach(() => {
  jest.clearAllMocks();
  mockSet.mockResolvedValue(undefined);
  mockSystemConfirms.mockReturnValue(false);
});

describe('useCopyText', () => {
  it('writes the text to the clipboard', async () => {
    const { result } = renderHook(() => useCopyText());

    await result.current('hello', 'Copied');

    expect(mockSet).toHaveBeenCalledWith('hello');
  });

  it('shows the confirmation when the system does not confirm the copy', async () => {
    const { result } = renderHook(() => useCopyText());

    await result.current('hello', 'Copied');

    expect(mockShowSnackbar).toHaveBeenCalledWith('success', 'Copied');
  });

  it('shows no snackbar when the system already confirms the copy', async () => {
    mockSystemConfirms.mockReturnValue(true);
    const { result } = renderHook(() => useCopyText());

    await result.current('hello', 'Copied');

    expect(mockShowSnackbar).not.toHaveBeenCalled();
  });

  it('rejects and shows no snackbar when the clipboard write fails', async () => {
    mockSet.mockRejectedValue(new Error('denied'));
    const { result } = renderHook(() => useCopyText());

    await expect(result.current('hello', 'Copied')).rejects.toThrow('denied');
    expect(mockShowSnackbar).not.toHaveBeenCalled();
  });
});
