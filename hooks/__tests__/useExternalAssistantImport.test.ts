/**
 * @jest-environment jsdom
 */
import { act, renderHook } from '@testing-library/react';
import * as Clipboard from 'expo-clipboard';

import { useExternalAssistantImport } from '@/hooks/useExternalAssistantImport';

jest.mock('expo-clipboard', () => ({ getStringAsync: jest.fn(), setStringAsync: jest.fn() }));
jest.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
jest.mock('@/utils/aiOnboarding/instructions', () => ({ buildExternalChatUrl: jest.fn() }));
jest.mock('@/context/SnackbarContext', () => ({
  useSnackbar: () => ({ showSnackbar: jest.fn() }),
}));
jest.mock('@/hooks/useCopyText', () => ({ useCopyText: () => jest.fn() }));
jest.mock('@/hooks/useNativeShareText', () => ({
  useNativeShareText: () => ({ shareText: jest.fn() }),
}));
jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));
jest.mock('@/utils/pickTextFile', () => ({ pickTextFile: jest.fn() }));

const getStringAsync = jest.mocked(Clipboard.getStringAsync);

const renderImport = () =>
  renderHook(() =>
    useExternalAssistantImport({
      buildInstructions: () => '',
      maxBytes: 10,
      accept: () => null,
      copy: { copiedPaste: 'a', copied: 'b', fileRead: 'c', tooLarge: 'd' },
      scope: 'test',
      visible: true,
    })
  );

describe('useExternalAssistantImport paste step', () => {
  it('fills the field from the clipboard when it opens', async () => {
    getStringAsync.mockResolvedValue('{"meals":[]}');
    const { result } = renderImport();

    await act(async () => result.current.openPaste());

    expect(result.current.pasteSheetProps.visible).toBe(true);
    expect(result.current.pasteSheetProps.text).toBe('{"meals":[]}');
  });

  it('opens with an empty field when the clipboard cannot be read', async () => {
    getStringAsync.mockRejectedValue(new Error('denied'));
    const { result } = renderImport();

    act(() => result.current.pasteSheetProps.onChangeText('old'));
    await act(async () => result.current.openPaste());

    expect(result.current.pasteSheetProps.visible).toBe(true);
    expect(result.current.pasteSheetProps.text).toBe('');
  });
});
