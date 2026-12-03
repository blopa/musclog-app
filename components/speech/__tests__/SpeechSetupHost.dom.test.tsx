import { act, render, screen, waitFor } from '@testing-library/react';

import { SpeechSetupHost } from '@/components/speech/SpeechSetupHost';
import {
  closeSpeechSetup,
  openSpeechSetup,
  resetSpeechSetupPromptForTests,
} from '@/services/speech/speechSetupPrompt';
import { SPEECH_SETUP_PROMPT_SEEN } from '@/constants/misc';

const mockStorage = new Map<string, string>();

jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: {
    getItem: (key: string) => Promise.resolve(mockStorage.has(key) ? mockStorage.get(key) : null),
    setItem: (key: string, value: string) => {
      mockStorage.set(key, value);

      return Promise.resolve();
    },
    removeItem: (key: string) => {
      mockStorage.delete(key);

      return Promise.resolve();
    },
  },
}));

let mockSettings = { isLoading: false, navCenterAction: 'voice' as 'voice' | 'camera' };
let mockAvailability = {
  readiness: 'needsDownload' as string,
  provider: 'local' as string | null,
  model: 'base' as string | null,
  reason: null,
};
let mockModelState = { kind: 'notInstalled' as string };

jest.mock('@/hooks/useSettings', () => ({ useSettings: () => mockSettings }));
jest.mock('@/hooks/useSpeechAvailability', () => ({
  useSpeechAvailability: () => mockAvailability,
}));
jest.mock('@/hooks/useLocalModel', () => ({
  useLocalModel: () => ({ state: mockModelState }),
}));
jest.mock('@/services/localModels/modelStore', () => ({
  localSpeechModelStores: {
    tiny: { manifest: { id: 'tiny' } },
    base: { manifest: { id: 'base' } },
    small: { manifest: { id: 'small' } },
  },
}));
jest.mock('@/components/speech/SpeechSetupDialog', () => ({
  SpeechSetupDialog: ({ visible }: { visible: boolean }) =>
    visible ? <div data-testid="speech-dialog" /> : null,
}));

const flush = () =>
  act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });

describe('SpeechSetupHost', () => {
  beforeEach(() => {
    mockStorage.clear();
    resetSpeechSetupPromptForTests();
    mockSettings = { isLoading: false, navCenterAction: 'voice' };
    mockAvailability = {
      readiness: 'needsDownload',
      provider: 'local',
      model: 'base',
      reason: null,
    };
    mockModelState = { kind: 'notInstalled' };
  });

  it('offers the download once when voice is the centre action and the model is missing', async () => {
    render(<SpeechSetupHost />);
    await flush();

    expect(screen.getByTestId('speech-dialog')).toBeTruthy();
    expect(mockStorage.get(SPEECH_SETUP_PROMPT_SEEN)).toBe('1');
  });

  it('does not reprompt after the offer was seen, even on a later mount', async () => {
    mockStorage.set(SPEECH_SETUP_PROMPT_SEEN, '1');
    render(<SpeechSetupHost />);
    await flush();

    expect(screen.queryByTestId('speech-dialog')).toBeNull();
  });

  it('never offers when the centre action is the camera', async () => {
    mockSettings = { isLoading: false, navCenterAction: 'camera' };
    render(<SpeechSetupHost />);
    await flush();

    expect(screen.queryByTestId('speech-dialog')).toBeNull();
    expect(mockStorage.has(SPEECH_SETUP_PROMPT_SEEN)).toBe(false);
  });

  it.each(['unavailable', 'needsSystemLanguage'])(
    'never offers a download when readiness is %s',
    async (readiness) => {
      mockAvailability = { readiness, provider: 'local', model: 'base', reason: null };
      render(<SpeechSetupHost />);
      await flush();

      expect(screen.queryByTestId('speech-dialog')).toBeNull();
      expect(mockStorage.has(SPEECH_SETUP_PROMPT_SEEN)).toBe(false);
    }
  );

  it('waits while settings are still loading', async () => {
    mockSettings = { isLoading: true, navCenterAction: 'voice' };
    render(<SpeechSetupHost />);
    await flush();

    expect(screen.queryByTestId('speech-dialog')).toBeNull();
    expect(mockStorage.has(SPEECH_SETUP_PROMPT_SEEN)).toBe(false);
  });

  it('does not offer while a download is already in progress', async () => {
    mockModelState = { kind: 'downloading' };
    render(<SpeechSetupHost />);
    await flush();

    expect(screen.queryByTestId('speech-dialog')).toBeNull();
    expect(mockStorage.has(SPEECH_SETUP_PROMPT_SEEN)).toBe(false);
  });

  it('opens on demand regardless of the seen flag and closes on request', async () => {
    mockStorage.set(SPEECH_SETUP_PROMPT_SEEN, '1');
    render(<SpeechSetupHost />);
    await flush();
    expect(screen.queryByTestId('speech-dialog')).toBeNull();

    act(() => openSpeechSetup('microphone'));
    expect(screen.getByTestId('speech-dialog')).toBeTruthy();

    act(() => closeSpeechSetup());
    await waitFor(() => expect(screen.queryByTestId('speech-dialog')).toBeNull());
  });
});
