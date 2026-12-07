/**
 * @jest-environment jsdom
 */

import { act, renderHook } from '@testing-library/react';

import type { SpeechEngineChoice, SpeechLocalModelChoice } from '@/constants/settings';
import type { SpeechModelId } from '@/constants/speechModels';
import { useSpeechAvailability } from '@/hooks/useSpeechAvailability';
import type { SystemSpeechProbe } from '@/utils/speechAvailability';

type FakeSnapshot = { state: { kind: string } };

const mockPlatform: { OS: string; Version: string | number } = { OS: 'android', Version: 34 };
const mockSettings: { speechEngine: SpeechEngineChoice; speechLocalModel: SpeechLocalModelChoice } =
  {
    speechEngine: 'auto',
    speechLocalModel: 'auto',
  };
const mockLanguage = { current: 'en' };
const mockProbe: { current: SystemSpeechProbe | null } = { current: null };
const mockProbeListeners = new Set<() => void>();
const mockDeviceOk = { current: true };
const mockBrowserSpeech = { current: false };
const mockSnapshots: Record<SpeechModelId, FakeSnapshot> = {
  tiny: { state: { kind: 'notInstalled' } },
  base: { state: { kind: 'notInstalled' } },
  small: { state: { kind: 'notInstalled' } },
};
const mockStoreListeners: Record<SpeechModelId, Set<() => void>> = {
  tiny: new Set(),
  base: new Set(),
  small: new Set(),
};
const mockGetProbe = jest.fn((_locale: string) => mockProbe.current);
const mockRefresh = jest.fn(async () => {});

jest.mock('react-native', () => ({
  get Platform() {
    return mockPlatform;
  },
}));

jest.mock('react-i18next', () => ({
  useTranslation: () => ({
    i18n: {
      get resolvedLanguage() {
        return mockLanguage.current;
      },
      language: mockLanguage.current,
    },
  }),
}));

jest.mock('@/hooks/useSettings', () => ({
  useSettings: () => mockSettings,
}));

jest.mock('@/services/speech/systemSpeechProbe', () => ({
  getSystemSpeechProbe: (locale: string) => mockGetProbe(locale),
  refreshSystemSpeechProbe: (...args: unknown[]) => mockRefresh(...(args as [])),
  subscribeSystemSpeechProbe: (listener: () => void) => {
    mockProbeListeners.add(listener);

    return () => {
      mockProbeListeners.delete(listener);
    };
  },
}));

jest.mock('@/services/localModels/modelStore', () => {
  const make = (id: SpeechModelId) => ({
    subscribe: (listener: () => void) => {
      mockStoreListeners[id].add(listener);

      return () => {
        mockStoreListeners[id].delete(listener);
      };
    },
    getSnapshot: () => mockSnapshots[id],
  });

  return {
    localSpeechModelStores: { tiny: make('tiny'), base: make('base'), small: make('small') },
  };
});

jest.mock('@/services/speech/speechAvailabilityService', () => ({
  speechModelReading: (_id: SpeechModelId, snapshot: FakeSnapshot) => ({
    supported: true,
    deviceOk: mockDeviceOk.current,
    installed: snapshot.state.kind === 'ready',
  }),
}));

jest.mock('@/utils/voiceInput', () => ({
  ...jest.requireActual('@/utils/voiceInput'),
  browserHasSpeechRecognition: () => mockBrowserSpeech.current,
}));

const READY_SYSTEM: SystemSpeechProbe = {
  serviceAvailable: true,
  onDevice: true,
  languageInstalled: true,
};
const NO_SERVICE: SystemSpeechProbe = {
  serviceAvailable: false,
  onDevice: true,
  languageInstalled: true,
};
const LANGUAGE_MISSING: SystemSpeechProbe = {
  serviceAvailable: true,
  onDevice: true,
  languageInstalled: false,
};

function setInstalled(...ids: SpeechModelId[]) {
  for (const id of ids) {
    mockSnapshots[id] = { state: { kind: 'ready' } };
  }
}

function notifyStores(id: SpeechModelId, snapshot: FakeSnapshot) {
  mockSnapshots[id] = snapshot;
  for (const listener of mockStoreListeners[id]) {
    listener();
  }
}

function notifyProbe(probe: SystemSpeechProbe | null) {
  mockProbe.current = probe;
  for (const listener of mockProbeListeners) {
    listener();
  }
}

beforeEach(() => {
  mockPlatform.OS = 'android';
  mockPlatform.Version = 34;
  mockSettings.speechEngine = 'auto';
  mockSettings.speechLocalModel = 'auto';
  mockLanguage.current = 'en';
  mockProbe.current = READY_SYSTEM;
  mockDeviceOk.current = true;
  mockBrowserSpeech.current = false;
  for (const id of ['tiny', 'base', 'small'] as const) {
    mockSnapshots[id] = { state: { kind: 'notInstalled' } };
  }
  mockRefresh.mockClear();
  mockGetProbe.mockClear();
});

describe('useSpeechAvailability', () => {
  it('is ready with the system recognizer on Android 13+', () => {
    const { result } = renderHook(() => useSpeechAvailability());

    expect(result.current).toEqual({
      readiness: 'ready',
      provider: 'system',
      model: null,
      reason: null,
    });
  });

  it('needs a download when the system service is missing and no model is installed', () => {
    mockProbe.current = NO_SERVICE;
    const { result } = renderHook(() => useSpeechAvailability());

    expect(result.current).toEqual({
      readiness: 'needsDownload',
      provider: 'local',
      model: 'base',
      reason: null,
    });
  });

  it('prefers an installed local model over a system recognizer whose language pack is missing', () => {
    mockProbe.current = LANGUAGE_MISSING;
    setInstalled('base');
    const { result } = renderHook(() => useSpeechAvailability());

    expect(result.current).toEqual({
      readiness: 'ready',
      provider: 'local',
      model: 'base',
      reason: null,
    });
  });

  it('uses an installed local model below Android 13', () => {
    mockPlatform.Version = 32;
    mockProbe.current = READY_SYSTEM;
    setInstalled('base');
    const { result } = renderHook(() => useSpeechAvailability());

    expect(result.current).toEqual({
      readiness: 'ready',
      provider: 'local',
      model: 'base',
      reason: null,
    });
  });

  it('needs a download below Android 13 with no model', () => {
    mockPlatform.Version = 32;
    const { result } = renderHook(() => useSpeechAvailability());

    expect(result.current).toEqual({
      readiness: 'needsDownload',
      provider: 'local',
      model: 'base',
      reason: null,
    });
  });

  it('is unavailable on a 1 GB device with no system recognizer', () => {
    mockProbe.current = NO_SERVICE;
    mockDeviceOk.current = false;
    const { result } = renderHook(() => useSpeechAvailability());

    expect(result.current).toEqual({
      readiness: 'unavailable',
      provider: null,
      model: null,
      reason: 'localUnsupported',
    });
  });

  it('is ready on iOS with the on-device recognizer', () => {
    mockPlatform.OS = 'ios';
    mockPlatform.Version = '17.4';
    mockProbe.current = { serviceAvailable: true, onDevice: true, languageInstalled: null };
    const { result } = renderHook(() => useSpeechAvailability());

    expect(result.current).toEqual({
      readiness: 'ready',
      provider: 'system',
      model: null,
      reason: null,
    });
  });

  it('needs a system language when the forced system choice lacks the language on iOS', () => {
    mockPlatform.OS = 'ios';
    mockPlatform.Version = '17.4';
    mockSettings.speechEngine = 'system';
    mockProbe.current = { serviceAvailable: true, onDevice: true, languageInstalled: false };
    const { result } = renderHook(() => useSpeechAvailability());

    expect(result.current).toEqual({
      readiness: 'needsSystemLanguage',
      provider: 'system',
      model: null,
      reason: null,
    });
  });

  it('stays unavailable with the system choice forced when the system recognizer fails', () => {
    mockSettings.speechEngine = 'system';
    mockProbe.current = NO_SERVICE;
    setInstalled('base');
    const { result } = renderHook(() => useSpeechAvailability());

    expect(result.current).toEqual({
      readiness: 'unavailable',
      provider: null,
      model: null,
      reason: 'systemNoService',
    });
  });

  it('ignores a working system recognizer when the local choice is forced', () => {
    mockSettings.speechEngine = 'local';
    setInstalled('base');
    const { result } = renderHook(() => useSpeechAvailability());

    expect(result.current).toEqual({
      readiness: 'ready',
      provider: 'local',
      model: 'base',
      reason: null,
    });
  });

  it('uses the preferred model when it is installed, even if another is too', () => {
    setInstalled('base', 'tiny');
    mockSettings.speechLocalModel = 'tiny';
    mockProbe.current = NO_SERVICE;
    const { result } = renderHook(() => useSpeechAvailability());

    expect(result.current).toEqual({
      readiness: 'ready',
      provider: 'local',
      model: 'tiny',
      reason: null,
    });
  });

  it('falls back to the auto order when the preferred model is not installed', () => {
    setInstalled('base');
    mockSettings.speechLocalModel = 'tiny';
    mockProbe.current = NO_SERVICE;
    const { result } = renderHook(() => useSpeechAvailability());

    expect(result.current).toEqual({
      readiness: 'ready',
      provider: 'local',
      model: 'base',
      reason: null,
    });
  });

  it('becomes ready when a store finishes its download', () => {
    mockProbe.current = NO_SERVICE;
    const { result } = renderHook(() => useSpeechAvailability());
    expect(result.current.readiness).toBe('needsDownload');

    act(() => {
      notifyStores('base', { state: { kind: 'ready' } });
    });

    expect(result.current).toEqual({
      readiness: 'ready',
      provider: 'local',
      model: 'base',
      reason: null,
    });
  });

  it('updates when the system probe notifies a change', () => {
    const { result } = renderHook(() => useSpeechAvailability());
    expect(result.current.provider).toBe('system');

    act(() => {
      notifyProbe(NO_SERVICE);
    });

    expect(result.current).toEqual({
      readiness: 'needsDownload',
      provider: 'local',
      model: 'base',
      reason: null,
    });
  });

  it('reads the new language from the shared probe when the app language changes', () => {
    const { rerender } = renderHook(() => useSpeechAvailability());

    expect(mockRefresh).toHaveBeenCalledWith();
    expect(mockGetProbe).toHaveBeenLastCalledWith('en');

    mockLanguage.current = 'de';
    rerender();

    expect(mockGetProbe).toHaveBeenLastCalledWith('de');
    expect(mockRefresh).toHaveBeenCalledTimes(1);
  });

  it('is ready in the browser when speech recognition exists', () => {
    mockPlatform.OS = 'web';
    mockBrowserSpeech.current = true;
    const { result } = renderHook(() => useSpeechAvailability());

    expect(result.current).toEqual({
      readiness: 'ready',
      provider: 'browser',
      model: null,
      reason: null,
    });
  });

  it('is unavailable on the web when the browser has no speech recognition', () => {
    mockPlatform.OS = 'web';
    mockBrowserSpeech.current = false;
    const { result } = renderHook(() => useSpeechAvailability());

    expect(result.current).toEqual({
      readiness: 'unavailable',
      provider: null,
      model: null,
      reason: 'platform',
    });
  });
});
