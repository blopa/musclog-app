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

type Options = Parameters<typeof useExternalAssistantImport>[0];

const baseOptions = (overrides: Partial<Options> = {}): Options => ({
  buildInstructions: () => '',
  maxBytes: 10,
  accept: () => null,
  copy: { copiedPaste: 'a', copied: 'b', fileRead: 'c', tooLarge: 'd' },
  scope: 'test',
  visible: true,
  ...overrides,
});

const renderImport = (overrides: Partial<Options> = {}) =>
  renderHook(
    (props: Partial<Options>) =>
      useExternalAssistantImport({ ...baseOptions(overrides), ...props }),
    {
      initialProps: {},
    }
  );

const deferredClipboard = () => {
  let resolve: (text: string) => void = () => {};
  getStringAsync.mockReturnValueOnce(
    new Promise<string>((done) => {
      resolve = done;
    })
  );
  return (text: string) => resolve(text);
};

describe('useExternalAssistantImport paste step', () => {
  beforeEach(() => {
    getStringAsync.mockReset();
  });

  it('takes clipboard text that accept accepts and keeps the paste sheet closed', async () => {
    getStringAsync.mockResolvedValue('{"meals":[]}');
    const accept = jest.fn(() => null);
    const { result } = renderImport({ accept });

    await act(async () => result.current.openPaste());

    expect(accept).toHaveBeenCalledWith('{"meals":[]}');
    expect(result.current.pasteSheetProps.visible).toBe(false);
    expect(result.current.pasteSheetProps.error).toBeNull();
  });

  it('opens the paste sheet with the text and the error when accept refuses it', async () => {
    getStringAsync.mockResolvedValue('{"schema":"other"}');
    const { result } = renderImport({ accept: () => 'wrong document' });

    await act(async () => result.current.openPaste());

    expect(result.current.pasteSheetProps.visible).toBe(true);
    expect(result.current.pasteSheetProps.text).toBe('{"schema":"other"}');
    expect(result.current.pasteSheetProps.error).toBe('wrong document');
  });

  it('clears the error when the person edits the field', async () => {
    getStringAsync.mockResolvedValue('{"schema":"other"}');
    const { result } = renderImport({ accept: () => 'wrong document' });

    await act(async () => result.current.openPaste());
    act(() => result.current.pasteSheetProps.onChangeText('{"schema":"fixed"}'));

    expect(result.current.pasteSheetProps.error).toBeNull();
    expect(result.current.pasteSheetProps.text).toBe('{"schema":"fixed"}');
  });

  it('opens an empty sheet without an error when the clipboard is empty', async () => {
    getStringAsync.mockResolvedValue('   ');
    const accept = jest.fn(() => 'should not run');
    const { result } = renderImport({ accept });

    await act(async () => result.current.openPaste());

    expect(accept).not.toHaveBeenCalled();
    expect(result.current.pasteSheetProps.visible).toBe(true);
    expect(result.current.pasteSheetProps.text).toBe('   ');
    expect(result.current.pasteSheetProps.error).toBeNull();
  });

  it('opens with an empty field when the clipboard cannot be read', async () => {
    getStringAsync.mockRejectedValue(new Error('denied'));
    const { result } = renderImport();

    act(() => result.current.pasteSheetProps.onChangeText('old'));
    await act(async () => result.current.openPaste());

    expect(result.current.pasteSheetProps.visible).toBe(true);
    expect(result.current.pasteSheetProps.text).toBe('');
  });

  it('opens the sheet with Musclog instructions as text, without accepting them', async () => {
    getStringAsync.mockResolvedValue('# Musclog workout plan (instructions revision 4)\n\nHelp me');
    const accept = jest.fn(() => 'should not run');
    const { result } = renderImport({ accept });

    await act(async () => result.current.openPaste());

    expect(accept).not.toHaveBeenCalled();
    expect(result.current.pasteSheetProps.visible).toBe(true);
    expect(result.current.pasteSheetProps.text).toBe(
      '# Musclog workout plan (instructions revision 4)\n\nHelp me'
    );
    expect(result.current.pasteSheetProps.error).toBeNull();
  });

  it('accepts nothing and opens no sheet when the modal closes during the clipboard read', async () => {
    const finishRead = deferredClipboard();
    const accept = jest.fn(() => null);
    const { result } = renderImport({ accept });

    await act(async () => result.current.openPaste());
    act(() => result.current.reset());
    await act(async () => finishRead('{"meals":[]}'));

    expect(accept).not.toHaveBeenCalled();
    expect(result.current.pasteSheetProps.visible).toBe(false);
  });

  it('accepts nothing and opens no sheet when the hook is hidden during the clipboard read', async () => {
    const finishRead = deferredClipboard();
    const accept = jest.fn(() => 'wrong document');
    const { result, rerender } = renderImport({ accept });

    await act(async () => result.current.openPaste());
    rerender({ visible: false });
    await act(async () => finishRead('{"meals":[]}'));

    expect(accept).not.toHaveBeenCalled();
    expect(result.current.pasteSheetProps.visible).toBe(false);
  });
});
