import { render, screen } from '@testing-library/react';

import { OnDeviceAiSection } from '@/components/settings/OnDeviceAiSection';

let mockMemory: number | null = 8e9;
let mockStatus: Record<string, unknown> = {};
let mockMain: Record<string, unknown> = {};
let mockText: Record<string, unknown> = {};
let mockRouter: Record<string, unknown> = {};
let mockRealCard = false;

const mockRouterRemove = jest.fn();
const mockDeleteBoth = jest.fn();
const mockFreeBytes = jest.fn();

jest.mock('expo-device', () => ({
  get totalMemory() {
    return mockMemory;
  },
  supportedCpuArchitectures: ['arm64-v8a'],
}));
jest.mock('react-native', () => {
  const rn = jest.requireActual('react-native');

  return Object.assign({}, rn, { Platform: { ...rn.Platform, OS: 'android' } });
});
jest.mock('@/components/localModels/ImportModelSheet', () => ({ ImportModelSheet: () => null }));
jest.mock('@/hooks/useTheme', () => ({ useTheme: () => require('@/theme').darkTheme }));
jest.mock('@/hooks/useSettings', () => ({ useSettings: () => ({ useOnDeviceAi: true }) }));
jest.mock('@/hooks/useOnDeviceStatus', () => ({ useOnDeviceStatus: () => mockStatus }));
jest.mock('@/hooks/useLocalModel', () => ({
  useLocalModel: (store?: { isText?: boolean; isRouter?: boolean }) => {
    if (store?.isText) return mockText;
    if (store?.isRouter) return mockRouter;
    return mockMain;
  },
}));
jest.mock('@react-native-community/netinfo', () => ({
  __esModule: true,
  default: { fetch: () => Promise.resolve({ type: 'wifi' }) },
}));
jest.mock('@/hooks/useStorageSizeFormatter', () => ({
  useStorageSizeFormatter: () => (bytes: number) => `${bytes}B`,
}));
jest.mock('@/services/localModels/modelStore', () => {
  const { DEFAULT_LOCAL_MODEL, LOCAL_TEXT_MODEL } = require('@/constants/localModels');
  const { checkSpace } = require('@/utils/localModels/install');
  const makeStore = (manifest: unknown, flags: Record<string, boolean>) => ({
    ...flags,
    manifest,
    getSpaceCheck: async (selection: unknown) =>
      checkSpace(await mockFreeBytes(), manifest, selection),
    start: jest.fn(),
    pause: jest.fn(),
    resume: jest.fn(),
    cancel: jest.fn(),
    remove: () => mockRouterRemove(),
  });

  return {
    getFreeDiskBytes: () => mockFreeBytes(),
    deleteLocalModel: () => mockDeleteBoth(),
    localModelStore: makeStore(DEFAULT_LOCAL_MODEL, { isText: false }),
    localTextModelStore: makeStore(LOCAL_TEXT_MODEL, { isText: true }),
    localRouterStore: makeStore(LOCAL_TEXT_MODEL, { isRouter: true }),
  };
});
jest.mock('@/services/onDeviceAiSetup', () => ({
  disableOnDeviceAi: jest.fn(),
  enableOnDeviceAi: jest.fn(),
  setOnDeviceEngine: jest.fn(),
}));
jest.mock('@/components/localModels/AppleIntelligenceStatus', () => ({
  AppleIntelligenceStatus: () => <div>apple-status</div>,
}));
jest.mock('@/components/localModels/LocalModelCard', () => {
  const actual = jest.requireActual('@/components/localModels/LocalModelCard');

  return {
    LocalModelCard: (props: { variant?: string }) =>
      mockRealCard ? (
        <actual.LocalModelCard {...props} />
      ) : (
        <div>{`card-${props.variant ?? 'main'}`}</div>
      ),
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
jest.mock('platework/src/components/TextButton', () => ({
  TextButton: ({ label, onPress }: { label: string; onPress: () => void }) => (
    <button onClick={onPress}>{label}</button>
  ),
}));
jest.mock('platework/src/components/Button', () => ({
  Button: ({ label, onPress }: { label: string; onPress: () => void }) => (
    <button onClick={onPress}>{label}</button>
  ),
}));
jest.mock('platework/src/components/SegmentedControl', () => ({ SegmentedControl: () => null }));
jest.mock('platework/src/components/ToggleInput', () => ({ ToggleInput: () => null }));
jest.mock('react-i18next', () => ({
  initReactI18next: { type: '3rdParty', init: () => undefined },
  useTranslation: () => ({ t: (key: string) => key, i18n: { language: 'en-US' } }),
}));

const snapshot = (kind: string, supported = true) => ({
  supported,
  state: { kind },
  projectorInstalled: false,
  updateAvailable: false,
});

describe('OnDeviceAiSection text model card', () => {
  beforeEach(() => {
    mockRealCard = false;
    mockMemory = 8e9;
    mockStatus = { engine: 'gguf', options: { apple: false, model: true }, appleState: 'x' };
    mockMain = snapshot('ready');
    mockText = snapshot('notInstalled');
    mockRouter = snapshot('notInstalled');
  });

  it('offers the chat model once the main one is ready on a phone with enough RAM', () => {
    render(<OnDeviceAiSection hostedProviderActive={false} />);
    expect(screen.getByText('card-main')).toBeTruthy();
    expect(screen.getByText('card-text')).toBeTruthy();
  });

  it('hides it on a 6 GB phone', () => {
    mockMemory = 5.6e9;
    render(<OnDeviceAiSection hostedProviderActive={false} />);
    expect(screen.queryByText('card-text')).toBeNull();
  });

  it('keeps an installed one reachable on a 6 GB phone', () => {
    mockMemory = 5.6e9;
    mockText = snapshot('ready');
    render(<OnDeviceAiSection hostedProviderActive={false} />);
    expect(screen.getByText('card-text')).toBeTruthy();
  });

  it('hides it until the main model is ready', () => {
    mockMain = snapshot('notInstalled');
    render(<OnDeviceAiSection hostedProviderActive={false} />);
    expect(screen.queryByText('card-text')).toBeNull();
  });

  it('hides it when the text store is unsupported', () => {
    mockText = snapshot('notInstalled', false);
    render(<OnDeviceAiSection hostedProviderActive={false} />);
    expect(screen.queryByText('card-text')).toBeNull();
  });

  it('hides it for the Apple engine', () => {
    mockStatus = { engine: 'apple', options: { apple: true, model: true }, appleState: 'x' };
    render(<OnDeviceAiSection hostedProviderActive={false} />);
    expect(screen.queryByText('card-text')).toBeNull();
  });
});

describe('OnDeviceAiSection voice model card', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockRealCard = true;
    mockMemory = 8e9;
    mockFreeBytes.mockResolvedValue(50 * 1024 ** 3);
    mockStatus = { engine: 'gguf', options: { apple: false, model: true }, appleState: 'x' };
    mockMain = snapshot('ready');
    mockText = snapshot('notInstalled');
    mockRouter = snapshot('ready');
  });

  it('never renders the voice router card, which lives in Smart routing', () => {
    render(<OnDeviceAiSection hostedProviderActive={false} />);
    expect(screen.queryByText('onDeviceAi.routerModel.heading')).toBeNull();
  });

  it('never renders the voice router card even when the router is installed', () => {
    mockRouter = snapshot('ready', true);
    render(<OnDeviceAiSection hostedProviderActive={false} />);
    expect(screen.queryByText('onDeviceAi.routerModel.heading')).toBeNull();
    expect(screen.queryByText('card-router')).toBeNull();
  });
});
