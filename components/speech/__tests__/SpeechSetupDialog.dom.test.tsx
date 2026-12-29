import { fireEvent, render, screen } from '@testing-library/react';

import { SpeechSetupDialog } from '@/components/speech/SpeechSetupDialog';

type Availability = {
  readiness: string;
  provider: string | null;
  model: string | null;
  reason: string | null;
};

let mockAvailability: Availability = {
  readiness: 'needsDownload',
  provider: 'local',
  model: 'base',
  reason: null,
};
const mockDownloadLanguage = jest.fn();
const mockShowSnackbar = jest.fn();

jest.mock('@/hooks/useSpeechAvailability', () => ({
  useSpeechAvailability: () => mockAvailability,
}));
jest.mock('@/hooks/useSpeechLanguageDownload', () => ({
  useSpeechLanguageDownload: () => mockDownloadLanguage,
}));
jest.mock('@/context/SnackbarContext', () => ({
  useSnackbar: () => ({ showSnackbar: mockShowSnackbar }),
}));
jest.mock('@/hooks/useTheme', () => ({ useTheme: () => require('@/theme').darkTheme }));
jest.mock('@/hooks/useStorageSizeFormatter', () => ({
  useStorageSizeFormatter: () => (bytes: number) => `${bytes}B`,
}));
jest.mock('@/components/localModels/LocalModelCard', () => ({
  LocalModelCard: ({
    store,
    variant,
  }: {
    store: { manifest: { id: string } };
    variant: string;
  }) => <div data-testid="model-card" data-store={store.manifest.id} data-variant={variant} />,
}));
jest.mock('@/components/modals/SpeechRecognitionSettingsModal', () => ({
  SpeechRecognitionSettingsModal: ({ visible }: { visible: boolean }) =>
    visible ? <div data-testid="settings-modal" /> : null,
}));
jest.mock('@/components/modals/CenteredModal', () => ({
  CenteredModal: ({
    visible,
    title,
    footer,
    children,
  }: {
    visible: boolean;
    title: string;
    footer: React.ReactNode;
    children: React.ReactNode;
  }) =>
    visible ? (
      <div>
        <h2>{title}</h2>
        {children}
        {footer}
      </div>
    ) : null,
}));
jest.mock('platework/src/components/Button', () => ({
  Button: ({ label, onPress }: { label: string; onPress: () => void }) => (
    <button onClick={onPress}>{label}</button>
  ),
}));
jest.mock('@/utils/localModels/install', () => ({
  totalDownloadBytes: () => 147000000,
}));
jest.mock('@/services/localModels/modelStore', () => ({
  localSpeechModelStores: {
    tiny: { manifest: { id: 'tiny' } },
    base: { manifest: { id: 'base' } },
    small: { manifest: { id: 'small' } },
  },
}));
jest.mock('react-i18next', () => {
  const t = (key: string) => key;
  const i18n = { language: 'en-US' };

  return {
    initReactI18next: { type: '3rdParty', init: () => undefined },
    useTranslation: () => ({ t, i18n }),
  };
});

const onClose = jest.fn();

function renderDialog(visible = true) {
  return render(<SpeechSetupDialog visible={visible} onClose={onClose} />);
}

describe('SpeechSetupDialog', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockAvailability = {
      readiness: 'needsDownload',
      provider: 'local',
      model: 'base',
      reason: null,
    };
  });

  it('offers the download of the model with its name, size and card', () => {
    renderDialog();

    expect(screen.getByText('speechRecognition.setup.title')).toBeTruthy();
    expect(screen.getByText('speechRecognition.setup.downloadMessage')).toBeTruthy();
    const card = screen.getByTestId('model-card');
    expect(card.getAttribute('data-store')).toBe('base');
    expect(card.getAttribute('data-variant')).toBe('speech');

    fireEvent.click(screen.getByText('speechRecognition.setup.notNow'));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('shows the language message and downloads the language, then closes', () => {
    mockAvailability = {
      readiness: 'needsSystemLanguage',
      provider: 'system',
      model: null,
      reason: null,
    };
    renderDialog();

    expect(screen.getByText('speechRecognition.setup.languageMessage')).toBeTruthy();
    fireEvent.click(screen.getByText('voiceInput.downloadLanguage'));

    expect(mockDownloadLanguage).toHaveBeenCalledTimes(1);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('explains a system without a speech service and opens the settings', () => {
    mockAvailability = {
      readiness: 'unavailable',
      provider: null,
      model: null,
      reason: 'systemNoService',
    };
    renderDialog();

    expect(screen.getByText('speechRecognition.unavailable.systemNoService')).toBeTruthy();
    expect(screen.queryByTestId('settings-modal')).toBeNull();

    fireEvent.click(screen.getByText('speechRecognition.setup.settings'));
    expect(screen.getByTestId('settings-modal')).toBeTruthy();
  });

  it('explains a device that cannot run the local model', () => {
    mockAvailability = {
      readiness: 'unavailable',
      provider: null,
      model: null,
      reason: 'localUnsupported',
    };
    renderDialog();

    expect(screen.getByText('speechRecognition.unavailable.localUnsupported')).toBeTruthy();
    expect(screen.queryByText('speechRecognition.unavailable.systemNoService')).toBeNull();
  });

  it('closes with a success toast once the model becomes ready while open', () => {
    const { rerender } = renderDialog();
    expect(mockShowSnackbar).not.toHaveBeenCalled();

    mockAvailability = { readiness: 'ready', provider: 'local', model: 'base', reason: null };
    rerender(<SpeechSetupDialog visible onClose={onClose} />);

    expect(mockShowSnackbar).toHaveBeenCalledTimes(1);
    expect(mockShowSnackbar).toHaveBeenCalledWith('success', 'speechRecognition.setup.ready');
    expect(onClose).toHaveBeenCalledTimes(1);

    rerender(<SpeechSetupDialog visible onClose={onClose} />);
    expect(mockShowSnackbar).toHaveBeenCalledTimes(1);
  });

  it('does not close or toast when it opens already ready', () => {
    mockAvailability = { readiness: 'ready', provider: 'local', model: 'base', reason: null };
    renderDialog();

    expect(mockShowSnackbar).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('renders nothing interactive while hidden', () => {
    renderDialog(false);

    expect(screen.queryByText('speechRecognition.setup.notNow')).toBeNull();
    expect(screen.queryByTestId('model-card')).toBeNull();
  });
});
