import { fireEvent, render, screen } from '@testing-library/react';
import { Platform } from 'react-native';

import { VoiceSettingsModal } from '@/components/modals/VoiceSettingsModal';
import { SETTINGS } from '@/constants/settingDefinitions';
import { SettingsService } from '@/database/services/SettingsService';

type Availability = {
  readiness: string;
  provider: string | null;
  model: string | null;
  reason: string | null;
};

let mockSettings = { speechEngine: 'auto', speechLocalModel: 'auto', isAiConfigured: true };
let mockAvailability: Availability = {
  readiness: 'ready',
  provider: 'local',
  model: 'base',
  reason: null,
};
const mockDownloadLanguage = jest.fn();
let mockDeviceOk: (id: string) => boolean = () => true;

jest.mock('@/components/modals/FullScreenModal', () => ({
  FullScreenModal: ({
    visible,
    title,
    children,
  }: {
    visible: boolean;
    title: string;
    children: React.ReactNode;
  }) =>
    visible ? (
      <div>
        <h2>{title}</h2>
        {children}
      </div>
    ) : null,
}));
jest.mock('@/components/localModels/LocalModelCard', () => ({
  LocalModelCard: ({
    store,
    variant,
  }: {
    store: { manifest: { id: string } };
    variant: string;
  }) => <div data-testid={`model-card-${store.manifest.id}`} data-variant={variant} />,
}));
jest.mock('lucide-react-native', () => ({ Mic: () => null }));
jest.mock('platework/src/components/ListGroup', () => ({
  ListGroup: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
jest.mock('platework/src/components/SettingsCard', () => ({
  SettingsCard: ({ title, onPress }: { title: string; onPress: () => void }) => (
    <button onClick={onPress}>{title}</button>
  ),
}));
jest.mock('@/components/settings/VoiceAutoSendPicker', () => ({
  VoiceAutoSendPicker: () => <div data-testid="auto-send" />,
}));
jest.mock('@/components/settings/VoiceToolsSheet', () => ({
  VoiceToolsSheet: ({ visible }: { visible: boolean }) =>
    visible ? <div data-testid="voice-tools-sheet" /> : null,
}));
jest.mock('@/components/speech/SpeechSetupDialog', () => ({
  SPEECH_UNAVAILABLE_KEYS: {
    platform: 'speechRecognition.unavailable.platform',
    systemNoService: 'speechRecognition.unavailable.systemNoService',
    systemNotOnDevice: 'speechRecognition.unavailable.systemNotOnDevice',
    localUnsupported: 'speechRecognition.unavailable.localUnsupported',
    localNotInstalled: 'speechRecognition.unavailable.localNotInstalled',
  },
}));
jest.mock('platework/src/components/Button', () => ({
  Button: ({ label, onPress }: { label: string; onPress: () => void }) => (
    <button onClick={onPress}>{label}</button>
  ),
}));
jest.mock('platework/src/components/SegmentedControl', () => ({
  SegmentedControl: ({
    value,
    options,
    onValueChange,
    testID,
  }: {
    value: string;
    options: { value: string; label: string }[];
    onValueChange: (value: string) => void;
    testID?: string;
  }) => (
    <div data-testid={testID} data-value={value}>
      {options.map((option) => (
        <button key={option.value} onClick={() => onValueChange(option.value)}>
          {option.label}
        </button>
      ))}
    </div>
  ),
}));
jest.mock('@/hooks/useSettings', () => ({ useSettings: () => mockSettings }));
jest.mock('@/hooks/useSpeechAvailability', () => ({
  useSpeechAvailability: () => mockAvailability,
}));
jest.mock('@/hooks/useSpeechLanguageDownload', () => ({
  useSpeechLanguageDownload: () => mockDownloadLanguage,
}));
jest.mock('@/hooks/useTheme', () => ({ useTheme: () => require('@/theme').darkTheme }));
jest.mock('@/database/services/SettingsService', () => ({
  SettingsService: { set: jest.fn() },
}));
jest.mock('@/services/localModels/modelStore', () => ({
  localSpeechModelStores: {
    tiny: { manifest: { id: 'tiny' } },
    base: { manifest: { id: 'base' } },
    small: { manifest: { id: 'small' } },
  },
}));
jest.mock('@/services/speech/speechAvailabilityService', () => ({
  speechModelDeviceOk: (id: string) => mockDeviceOk(id),
}));
jest.mock('react-i18next', () => {
  const t = (key: string) => key;
  const i18n = { language: 'en-US' };

  return {
    initReactI18next: { type: '3rdParty', init: () => undefined },
    useTranslation: () => ({ t, i18n }),
  };
});

const setSpy = SettingsService.set as jest.Mock;

function setPlatform(os: 'android' | 'web') {
  Object.defineProperty(Platform, 'OS', { configurable: true, get: () => os });
}

function renderModal() {
  return render(<VoiceSettingsModal visible onClose={jest.fn()} />);
}

describe('VoiceSettingsModal', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    setPlatform('android');
    mockSettings = { speechEngine: 'auto', speechLocalModel: 'auto', isAiConfigured: true };
    mockAvailability = { readiness: 'ready', provider: 'local', model: 'base', reason: null };
    mockDeviceOk = () => true;
  });

  it.each([
    [
      { readiness: 'ready', provider: 'local', model: 'base', reason: null },
      'speechRecognition.status.ready.local',
    ],
    [
      { readiness: 'needsDownload', provider: 'local', model: 'base', reason: null },
      'speechRecognition.status.needsDownload',
    ],
    [
      { readiness: 'needsSystemLanguage', provider: 'system', model: null, reason: null },
      'speechRecognition.status.needsSystemLanguage',
    ],
  ])('shows the status for %o', (availability, key) => {
    mockAvailability = availability;
    renderModal();

    expect(screen.getByTestId('speech-status').textContent).toContain(key);
  });

  it('shows the unavailable status and its reason', () => {
    mockAvailability = {
      readiness: 'unavailable',
      provider: null,
      model: null,
      reason: 'systemNoService',
    };
    renderModal();

    const status = screen.getByTestId('speech-status').textContent ?? '';
    expect(status).toContain('speechRecognition.status.unavailable');
    expect(status).toContain('speechRecognition.unavailable.systemNoService');
  });

  it('lists the engines and saves the chosen one', () => {
    renderModal();

    expect(screen.getByText('speechRecognition.engine.auto')).toBeTruthy();
    expect(screen.getByText('speechRecognition.engine.system')).toBeTruthy();
    expect(screen.getByText('speechRecognition.engine.local')).toBeTruthy();

    fireEvent.click(screen.getByText('speechRecognition.engine.local'));
    expect(setSpy).toHaveBeenCalledWith(SETTINGS.speechEngine, 'local');
  });

  it('offers auto plus only the models that fit the device and saves the choice', () => {
    mockDeviceOk = (id) => id !== 'small';
    renderModal();

    expect(screen.getByText('speechRecognition.models.option.auto')).toBeTruthy();
    expect(screen.getByText('speechRecognition.models.option.tiny')).toBeTruthy();
    expect(screen.getByText('speechRecognition.models.option.base')).toBeTruthy();
    expect(screen.queryByText('speechRecognition.models.option.small')).toBeNull();

    fireEvent.click(screen.getByText('speechRecognition.models.option.tiny'));
    expect(setSpy).toHaveBeenCalledWith(SETTINGS.speechLocalModel, 'tiny');
  });

  it('renders one speech model card per fitting model', () => {
    mockDeviceOk = (id) => id !== 'small';
    renderModal();

    const tiny = screen.getByTestId('model-card-tiny');
    const base = screen.getByTestId('model-card-base');
    expect(tiny.getAttribute('data-variant')).toBe('speech');
    expect(base.getAttribute('data-variant')).toBe('speech');
    expect(screen.queryByTestId('model-card-small')).toBeNull();
  });

  it('shows the system-language download on android and calls the hook', () => {
    renderModal();

    fireEvent.click(screen.getByText('voiceInput.downloadLanguage'));
    expect(mockDownloadLanguage).toHaveBeenCalledTimes(1);
  });

  it('hides engine, models and language sections on web but keeps the status', () => {
    setPlatform('web');
    renderModal();

    expect(screen.getByTestId('speech-status')).toBeTruthy();
    expect(screen.queryByText('speechRecognition.engine.heading')).toBeNull();
    expect(screen.queryByText('speechRecognition.models.heading')).toBeNull();
    expect(screen.queryByText('voiceInput.downloadLanguage')).toBeNull();
    expect(screen.queryByTestId('model-card-base')).toBeNull();
  });

  it('offers the voice tools and auto-send once speech is ready and AI is set up', () => {
    renderModal();

    expect(screen.getByTestId('auto-send')).toBeTruthy();
    expect(screen.queryByTestId('voice-tools-sheet')).toBeNull();

    fireEvent.click(screen.getByText('voiceInput.tools.rowTitle'));
    expect(screen.getByTestId('voice-tools-sheet')).toBeTruthy();
  });

  it('leaves the tools row out without AI but keeps auto-send', () => {
    mockSettings = { speechEngine: 'auto', speechLocalModel: 'auto', isAiConfigured: false };
    renderModal();

    expect(screen.queryByText('voiceInput.tools.rowTitle')).toBeNull();
    expect(screen.getByTestId('auto-send')).toBeTruthy();
  });

  it('shows no voice commands while speech still needs a download', () => {
    mockAvailability = {
      readiness: 'needsDownload',
      provider: 'local',
      model: 'base',
      reason: null,
    };
    renderModal();

    expect(screen.queryByText('voiceInput.tools.sectionTitle')).toBeNull();
    expect(screen.queryByText('voiceInput.tools.rowTitle')).toBeNull();
    expect(screen.queryByTestId('auto-send')).toBeNull();
  });
});
