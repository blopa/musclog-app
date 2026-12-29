import { fireEvent, render, screen, waitFor } from '@testing-library/react';

import { LocalModelCard } from '@/components/localModels/LocalModelCard';
import { useSmartRoutingAddOn } from '@/components/localModels/useSmartRoutingAddOn';
import { localRouterStore, localTextModelStore } from '@/services/localModels/modelStore';

let mockModel: Record<string, unknown> = {};
const mockStart = jest.fn();
const mockPause = jest.fn();
const mockCancel = jest.fn();
const mockFreeBytes = jest.fn();

jest.mock('@/services/localModels/webSimulation', () => ({
  isLocalModelSimulated: () => true,
}));
jest.mock('@/hooks/useTheme', () => ({ useTheme: () => require('@/theme').darkTheme }));
jest.mock('@react-native-community/netinfo', () => ({
  __esModule: true,
  default: { fetch: () => Promise.resolve({ type: 'wifi' }) },
}));
let mockTextModel: Record<string, unknown> = {};
let mockRouterModel: Record<string, unknown> = {};
const mockRemove = jest.fn();
const mockDeleteBoth = jest.fn();
jest.mock('@/hooks/useLocalModel', () => ({
  useLocalModel: (store?: { kind: 'main' | 'text' | 'router' }) =>
    ({ main: mockModel, text: mockTextModel, router: mockRouterModel })[store?.kind ?? 'main'],
}));
jest.mock('@/hooks/useStorageSizeFormatter', () => ({
  useStorageSizeFormatter: () => (bytes: number) => `${bytes}B`,
}));
jest.mock('@/services/localModels/modelStore', () => {
  const {
    DEFAULT_LOCAL_MODEL,
    LOCAL_TEXT_MODEL,
    VOICE_ROUTER_MODEL,
  } = require('@/constants/localModels');
  const { checkSpace } = require('@/utils/localModels/install');
  const makeStore = (manifest: unknown, kind: string) => ({
    kind,
    manifest,
    getSpaceCheck: async (selection: unknown) =>
      checkSpace(await mockFreeBytes(), manifest, selection),
    start: (selection: unknown) => mockStart(selection),
    pause: () => mockPause(),
    resume: jest.fn(),
    cancel: () => mockCancel(),
    remove: () => mockRemove(),
  });

  return {
    getFreeDiskBytes: () => mockFreeBytes(),
    deleteLocalModel: () => mockDeleteBoth(),
    localModelStore: makeStore(DEFAULT_LOCAL_MODEL, 'main'),
    localTextModelStore: makeStore(LOCAL_TEXT_MODEL, 'text'),
    localRouterStore: makeStore(VOICE_ROUTER_MODEL, 'router'),
  };
});
jest.mock('@/components/modals/ConfirmationModal', () => ({
  ConfirmationModal: ({
    visible,
    message,
    title,
    onConfirm,
  }: {
    visible: boolean;
    message: string;
    title: string;
    onConfirm: () => void;
  }) =>
    visible ? (
      <div>
        <span>{title}</span>
        <span>{message}</span>
        <button onClick={onConfirm}>confirm-delete</button>
      </div>
    ) : null,
}));
jest.mock('@/components/localModels/ImportModelSheet', () => ({
  ImportModelSheet: ({ visible, onClose }: { visible: boolean; onClose: () => void }) =>
    visible ? (
      <div>
        <span>import-sheet</span>
        <button onClick={onClose}>close-sheet</button>
      </div>
    ) : null,
}));
jest.mock('platework/src/components/ToggleInput', () => ({ ToggleInput: () => null }));
jest.mock('platework/src/components/TextButton', () => ({
  TextButton: ({ label, onPress }: { label: string; onPress: () => void }) => (
    <button onClick={onPress}>{label}</button>
  ),
}));
jest.mock('platework/src/components/Button', () => ({
  Button: ({
    label,
    onPress,
    disabled,
    testID,
  }: {
    label: string;
    onPress: () => void;
    disabled?: boolean;
    testID?: string;
  }) => (
    <button data-testid={testID} disabled={disabled} onClick={onPress}>
      {label}
    </button>
  ),
}));
jest.mock('react-i18next', () => ({
  initReactI18next: { type: '3rdParty', init: () => undefined },
  useTranslation: () => ({ t: (key: string) => key, i18n: { language: 'en-US' } }),
}));

const selection = { withProjector: true };
const routerSelection = { withProjector: false };

function CardWithSmartRouting() {
  const smartRouting = useSmartRoutingAddOn();

  return <LocalModelCard selection={selection} smartRouting={smartRouting} />;
}

describe('LocalModelCard', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockFreeBytes.mockResolvedValue(50 * 1024 ** 3);
    mockModel = {
      state: { kind: 'notInstalled' },
      projectorInstalled: false,
      updateAvailable: false,
    };
    mockTextModel = {
      state: { kind: 'notInstalled' },
      projectorInstalled: false,
      updateAvailable: false,
    };
    mockRouterModel = {
      state: { kind: 'notInstalled' },
      projectorInstalled: false,
      updateAvailable: false,
    };
  });

  it('offers the download and starts it with the chosen selection', async () => {
    render(<LocalModelCard selection={selection} />);
    fireEvent.click(await screen.findByText('onDeviceAi.model.actions.download'));
    expect(mockStart).toHaveBeenCalledWith(selection);
  });

  it('downloads Smart routing with the model, with its box already checked', async () => {
    mockRouterModel = { ...mockRouterModel, supported: true };
    render(<CardWithSmartRouting />);

    expect(screen.getByRole('checkbox').getAttribute('aria-checked')).toBe('true');
    fireEvent.click(await screen.findByText('onDeviceAi.model.actions.download'));

    expect(mockStart.mock.calls).toEqual([[selection], [routerSelection]]);
  });

  it('downloads only the model once the Smart routing box is unchecked', async () => {
    mockRouterModel = { ...mockRouterModel, supported: true };
    render(<CardWithSmartRouting />);

    fireEvent.click(screen.getByRole('checkbox'));
    fireEvent.click(await screen.findByText('onDeviceAi.model.actions.download'));

    expect(mockStart.mock.calls).toEqual([[selection]]);
  });

  it('offers no box when Smart routing is already installed', async () => {
    mockRouterModel = { ...mockRouterModel, supported: true, state: { kind: 'ready' } };
    render(<CardWithSmartRouting />);

    expect(screen.queryByRole('checkbox')).toBeNull();
    fireEvent.click(await screen.findByText('onDeviceAi.model.actions.download'));

    expect(mockStart.mock.calls).toEqual([[selection]]);
  });

  it('disables the download when the phone has no room', async () => {
    mockFreeBytes.mockResolvedValue(1024);
    render(<LocalModelCard selection={selection} />);
    await screen.findByText('onDeviceAi.model.notEnoughSpace');
    expect(
      (screen.getByText('onDeviceAi.model.actions.download') as HTMLButtonElement).disabled
    ).toBe(true);
  });

  it('shows no download button when the screen owns it', async () => {
    render(<LocalModelCard selection={selection} hideDownloadButton />);
    await waitFor(() => expect(mockFreeBytes).toHaveBeenCalled());
    expect(screen.queryByText('onDeviceAi.model.actions.download')).toBeNull();
  });

  it('shows progress with pause and cancel while downloading', () => {
    mockModel = {
      state: { kind: 'downloading', receivedBytes: 50, totalBytes: 100 },
      projectorInstalled: false,
      updateAvailable: false,
    };
    render(<LocalModelCard selection={selection} />);
    expect(screen.getByRole('progressbar')).toBeTruthy();
    fireEvent.click(screen.getByText('onDeviceAi.model.actions.pause'));
    expect(mockPause).toHaveBeenCalled();
    expect(screen.getByText('onDeviceAi.model.actions.cancel')).toBeTruthy();
  });

  it('says why a download failed and offers a retry', async () => {
    mockModel = {
      state: { kind: 'failed', reason: 'checksum' },
      projectorInstalled: false,
      updateAvailable: false,
    };
    render(<LocalModelCard selection={selection} />);
    expect(screen.getByRole('alert').textContent).toBe('onDeviceAi.model.failure.checksum');
    expect(await screen.findByText('onDeviceAi.model.actions.retry')).toBeTruthy();
  });

  it('offers delete only where the screen allows it', () => {
    mockModel = { state: { kind: 'ready' }, projectorInstalled: true, updateAvailable: false };
    const { rerender } = render(<LocalModelCard selection={selection} />);
    expect(screen.queryByText('onDeviceAi.model.actions.delete')).toBeNull();
    rerender(<LocalModelCard selection={selection} allowDelete />);
    expect(screen.getByText('onDeviceAi.model.actions.delete')).toBeTruthy();
    expect(screen.getByText('onDeviceAi.model.state.readyWithPhotos')).toBeTruthy();
  });

  it('shows the text variant with its heading, description and no photos toggle', async () => {
    mockTextModel = {
      state: { kind: 'ready' },
      projectorInstalled: false,
      updateAvailable: false,
    };
    render(
      <LocalModelCard
        store={localTextModelStore}
        variant="text"
        selection={{ withProjector: false }}
        onSelectionChange={jest.fn()}
        allowDelete
      />
    );
    expect(screen.getByText('onDeviceAi.textModel.heading')).toBeTruthy();
    expect(screen.getByText('onDeviceAi.textModel.description')).toBeTruthy();
    expect(screen.getByText('onDeviceAi.textModel.state.ready')).toBeTruthy();
    expect(screen.queryByText('onDeviceAi.model.state.readyText')).toBeNull();
    fireEvent.click(screen.getByText('onDeviceAi.textModel.actions.delete'));
    expect(screen.getByText('onDeviceAi.textModel.delete.title')).toBeTruthy();
    expect(screen.getByText('onDeviceAi.textModel.delete.message')).toBeTruthy();
    fireEvent.click(screen.getByText('confirm-delete'));
    await waitFor(() => expect(mockRemove).toHaveBeenCalled());
    expect(mockDeleteBoth).not.toHaveBeenCalled();
  });

  it('downloads the text model through its own store', async () => {
    render(
      <LocalModelCard
        store={localTextModelStore}
        variant="text"
        selection={{ withProjector: false }}
      />
    );
    fireEvent.click(await screen.findByText('onDeviceAi.model.actions.download'));
    expect(mockStart).toHaveBeenCalledWith({ withProjector: false });
  });

  it('warns that the chat model goes too when the main model is deleted', () => {
    mockModel = { state: { kind: 'ready' }, projectorInstalled: true, updateAvailable: false };
    mockTextModel = { state: { kind: 'ready' }, projectorInstalled: false, updateAvailable: false };
    render(<LocalModelCard selection={selection} allowDelete />);
    fireEvent.click(screen.getByText('onDeviceAi.model.actions.delete'));
    expect(screen.getByText('onDeviceAi.model.delete.messageWithTextModel')).toBeTruthy();
  });

  it('keeps the plain delete message when only the voice router is installed', () => {
    mockModel = { state: { kind: 'ready' }, projectorInstalled: true, updateAvailable: false };
    mockRouterModel = {
      state: { kind: 'ready' },
      projectorInstalled: false,
      updateAvailable: false,
    };
    render(<LocalModelCard selection={selection} allowDelete />);
    fireEvent.click(screen.getByText('onDeviceAi.model.actions.delete'));
    expect(screen.getByText('onDeviceAi.model.delete.message')).toBeTruthy();
    expect(screen.queryByText('onDeviceAi.model.delete.messageWithTextModel')).toBeNull();
  });

  it('shows the router variant and deletes only the router', async () => {
    mockRouterModel = {
      state: { kind: 'ready' },
      projectorInstalled: false,
      updateAvailable: false,
    };
    render(
      <LocalModelCard
        store={localRouterStore}
        variant="router"
        selection={{ withProjector: false }}
        onSelectionChange={jest.fn()}
        allowDelete
      />
    );
    expect(screen.getByText('onDeviceAi.routerModel.heading')).toBeTruthy();
    expect(screen.getByText('onDeviceAi.routerModel.description')).toBeTruthy();
    expect(screen.getByText('onDeviceAi.routerModel.state.ready')).toBeTruthy();
    fireEvent.click(screen.getByText('onDeviceAi.routerModel.actions.delete'));
    expect(screen.getByText('onDeviceAi.routerModel.delete.title')).toBeTruthy();
    expect(screen.getByText('onDeviceAi.routerModel.delete.message')).toBeTruthy();
    fireEvent.click(screen.getByText('confirm-delete'));
    await waitFor(() => expect(mockRemove).toHaveBeenCalled());
    expect(mockDeleteBoth).not.toHaveBeenCalled();
  });

  it('keeps the plain delete message without the optional models', () => {
    mockModel = { state: { kind: 'ready' }, projectorInstalled: true, updateAvailable: false };
    render(<LocalModelCard selection={selection} allowDelete />);
    fireEvent.click(screen.getByText('onDeviceAi.model.actions.delete'));
    expect(screen.getByText('onDeviceAi.model.delete.message')).toBeTruthy();
  });

  describe('import from files', () => {
    it('offers the import only while idle and when the device supports it', () => {
      mockModel = { state: { kind: 'notInstalled' }, supported: false, updateAvailable: false };
      const { rerender } = render(<LocalModelCard selection={selection} />);
      expect(screen.queryByText('onDeviceAi.model.import.button')).toBeNull();
      expect(screen.getByTestId('local-model-download')).toBeTruthy();

      mockModel = { state: { kind: 'notInstalled' }, supported: true, updateAvailable: false };
      rerender(<LocalModelCard selection={selection} />);
      expect(screen.getByText('onDeviceAi.model.import.button')).toBeTruthy();

      mockModel = {
        state: { kind: 'failed', reason: 'network' },
        supported: true,
        updateAvailable: false,
      };
      rerender(<LocalModelCard selection={selection} />);
      expect(screen.getByText('onDeviceAi.model.import.button')).toBeTruthy();

      mockModel = { state: { kind: 'ready' }, supported: true, updateAvailable: false };
      rerender(<LocalModelCard selection={selection} />);
      expect(screen.queryByText('onDeviceAi.model.import.button')).toBeNull();
    });

    it('puts the download test id on the button on a supported device', async () => {
      mockModel = { state: { kind: 'notInstalled' }, supported: true, updateAvailable: false };
      render(<LocalModelCard selection={selection} />);
      const button = await screen.findByTestId('local-model-download');
      expect(button.textContent).toBe('onDeviceAi.model.actions.download');
    });

    it('opens the import sheet from the card', () => {
      mockModel = { state: { kind: 'notInstalled' }, supported: true, updateAvailable: false };
      render(<LocalModelCard selection={selection} />);
      expect(screen.queryByText('import-sheet')).toBeNull();
      fireEvent.click(screen.getByText('onDeviceAi.model.import.button'));
      expect(screen.getByText('import-sheet')).toBeTruthy();
    });

    it('shows importing progress with cancel but no pause, and keeps the sheet mounted', () => {
      mockModel = {
        state: { kind: 'notInstalled' },
        supported: true,
        projectorInstalled: false,
        updateAvailable: false,
      };
      const { rerender } = render(<LocalModelCard selection={selection} />);
      fireEvent.click(screen.getByText('onDeviceAi.model.import.button'));
      expect(screen.getByText('import-sheet')).toBeTruthy();

      mockModel = {
        state: { kind: 'importing', receivedBytes: 30, totalBytes: 100 },
        supported: true,
        projectorInstalled: false,
        updateAvailable: false,
      };
      rerender(<LocalModelCard selection={selection} />);
      expect(screen.getByRole('progressbar')).toBeTruthy();
      expect(screen.getByText('onDeviceAi.model.state.importing')).toBeTruthy();
      expect(screen.queryByText('onDeviceAi.model.actions.pause')).toBeNull();
      expect(screen.queryByText('onDeviceAi.model.import.button')).toBeNull();
      expect(screen.getByText('import-sheet')).toBeTruthy();
      fireEvent.click(screen.getByText('onDeviceAi.model.actions.cancel'));
      expect(mockCancel).toHaveBeenCalled();
    });
  });
});
