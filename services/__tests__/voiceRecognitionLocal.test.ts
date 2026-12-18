import type { SpeechModelId } from '@/constants/speechModels';
import { createRecognitionController, type RecognitionHost } from '@/services/voiceRecognition';
import { VOICE_FINISH_TIMEOUT_MS } from '@/utils/voiceInput';

type Listener = (payload: unknown) => void;

type FakeRecognizer = {
  listeners: Map<string, Listener[]>;
  emit: (event: string, payload?: unknown) => void;
  addListener: jest.Mock;
  start: jest.Mock;
  stop: jest.Mock;
  abort: jest.Mock;
  finishTimeoutMs?: number;
};

function fakeRecognizer(finishTimeoutMs?: number): FakeRecognizer {
  const listeners = new Map<string, Listener[]>();
  const recognizer: FakeRecognizer = {
    listeners,
    emit: (event, payload) => {
      for (const listener of listeners.get(event) ?? []) {
        listener(payload);
      }
    },
    addListener: jest.fn((event: string, listener: Listener) => {
      listeners.set(event, [...(listeners.get(event) ?? []), listener]);

      return { remove: jest.fn() };
    }),
    start: jest.fn(),
    stop: jest.fn(),
    abort: jest.fn(),
    finishTimeoutMs,
  };

  return recognizer;
}

const mockSystem = fakeRecognizer();
const mockLocal = fakeRecognizer(20000);
const mockPermissions = {
  getPermissionsAsync: jest.fn(async () => ({ granted: true, canAskAgain: true })),
  requestPermissionsAsync: jest.fn(async () => ({ granted: true, canAskAgain: true })),
  getMicrophonePermissionsAsync: jest.fn(async () => ({ granted: true, canAskAgain: true })),
  requestMicrophonePermissionsAsync: jest.fn(async () => ({ granted: true, canAskAgain: true })),
};
const mockReadAvailability = jest.fn();
const mockCreateLocal = jest.fn(() => mockLocal);
const mockHandleError = jest.fn();

jest.mock('react-native', () => ({ Platform: { OS: 'android', Version: 34 } }));

jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(() => Promise.resolve()),
  performAndroidHapticsAsync: jest.fn(() => Promise.resolve()),
  ImpactFeedbackStyle: { Light: 'light', Medium: 'medium' },
  AndroidHaptics: { Virtual_Key: 'virtual_key', Context_Click: 'context_click' },
}));

jest.mock('@/utils/handleError', () => ({
  handleError: (...args: unknown[]) => mockHandleError(...args),
}));

jest.mock('@/services/speech/speechModule', () => ({
  loadSpeechModule: () => ({
    ...mockPermissions,
    addListener: (event: string, listener: Listener) => mockSystem.addListener(event, listener),
    start: (options: unknown) => mockSystem.start(options),
    stop: () => mockSystem.stop(),
    abort: () => mockSystem.abort(),
    isRecognitionAvailable: () => true,
    supportsOnDeviceRecognition: () => true,
  }),
}));

jest.mock('@/services/speech/localSpeechEngine', () => ({
  createLocalSpeechRecognizer: () => mockCreateLocal(),
}));

jest.mock('@/services/speech/speechAvailabilityService', () => ({
  readSpeechAvailability: (locale: string) => mockReadAvailability(locale),
}));

type Availability = {
  readiness: 'ready' | 'needsDownload' | 'needsSystemLanguage' | 'unavailable';
  provider: 'system' | 'local' | 'browser' | null;
  model: SpeechModelId | null;
  reason: null;
};

const READY_SYSTEM: Availability = {
  readiness: 'ready',
  provider: 'system',
  model: null,
  reason: null,
};
const READY_LOCAL: Availability = {
  readiness: 'ready',
  provider: 'local',
  model: 'base',
  reason: null,
};

function host(overrides: Partial<RecognitionHost> = {}) {
  return {
    locale: 'en-US',
    autoSendMs: 0,
    level: { reset: jest.fn(), push: jest.fn() },
    onStart: jest.fn(),
    onPhaseChange: jest.fn(),
    onLiveText: jest.fn(),
    onEnd: jest.fn(),
    ...overrides,
  } as RecognitionHost & { onEnd: jest.Mock; onLiveText: jest.Mock };
}

async function flush() {
  for (let i = 0; i < 20; i += 1) {
    await Promise.resolve();
  }
}

function resetFake(recognizer: FakeRecognizer) {
  recognizer.listeners.clear();
  recognizer.addListener.mockClear();
  recognizer.start.mockClear();
  recognizer.stop.mockClear();
  recognizer.abort.mockClear();
}

beforeEach(() => {
  jest.clearAllMocks();
  resetFake(mockSystem);
  resetFake(mockLocal);
  mockPermissions.getPermissionsAsync.mockResolvedValue({ granted: true, canAskAgain: true });
  mockPermissions.getMicrophonePermissionsAsync.mockResolvedValue({
    granted: true,
    canAskAgain: true,
  });
  mockPermissions.requestMicrophonePermissionsAsync.mockResolvedValue({
    granted: true,
    canAskAgain: true,
  });
  mockReadAvailability.mockResolvedValue(READY_LOCAL);
});

describe('createRecognitionController with the local recognizer', () => {
  it('creates the local recognizer and never starts the system one', async () => {
    const controller = createRecognitionController();
    controller.press(host());
    await flush();

    expect(mockCreateLocal).toHaveBeenCalledTimes(1);
    expect(mockLocal.start).toHaveBeenCalledWith(
      expect.objectContaining({ requiresOnDeviceRecognition: true })
    );
    expect(mockSystem.start).not.toHaveBeenCalled();
    controller.dispose();
  });

  it('checks the microphone permission only, never the speech-recognition one', async () => {
    const controller = createRecognitionController();
    controller.press(host());
    await flush();

    expect(mockPermissions.getMicrophonePermissionsAsync).toHaveBeenCalled();
    expect(mockPermissions.getPermissionsAsync).not.toHaveBeenCalled();
    expect(mockPermissions.requestPermissionsAsync).not.toHaveBeenCalled();
    controller.dispose();
  });

  it('ends with a permission failure when the microphone was denied for good', async () => {
    mockPermissions.getMicrophonePermissionsAsync.mockResolvedValue({
      granted: false,
      canAskAgain: false,
    });
    const onEnd = jest.fn();
    const controller = createRecognitionController();
    controller.press(host({ onEnd }));
    await flush();

    expect(onEnd).toHaveBeenCalledWith({ kind: 'failure', failure: 'permission' });
    expect(mockCreateLocal).not.toHaveBeenCalled();
    expect(mockLocal.start).not.toHaveBeenCalled();
  });

  it('ends with unavailable and starts nothing when readiness is not ready', async () => {
    mockReadAvailability.mockResolvedValue({
      ...READY_LOCAL,
      readiness: 'unavailable',
      provider: null,
      model: null,
    });
    const onEnd = jest.fn();
    const controller = createRecognitionController();
    controller.press(host({ onEnd }));
    await flush();

    expect(onEnd).toHaveBeenCalledWith({ kind: 'failure', failure: 'unavailable' });
    expect(mockCreateLocal).not.toHaveBeenCalled();
    expect(mockSystem.start).not.toHaveBeenCalled();
    expect(mockLocal.start).not.toHaveBeenCalled();
  });

  it('abandons a released hold after the recognizer finish timeout, not the 6000 ms default', async () => {
    jest.useFakeTimers();
    try {
      const onEnd = jest.fn();
      const controller = createRecognitionController();
      controller.press(host({ onEnd }));
      await flush();
      mockLocal.emit('start');
      controller.release();

      jest.advanceTimersByTime(VOICE_FINISH_TIMEOUT_MS);
      expect(onEnd).not.toHaveBeenCalled();
      expect(mockLocal.abort).not.toHaveBeenCalled();

      jest.advanceTimersByTime(20000 - VOICE_FINISH_TIMEOUT_MS);
      expect(mockLocal.abort).toHaveBeenCalledTimes(1);
      expect(onEnd).toHaveBeenCalledTimes(1);
    } finally {
      jest.useRealTimers();
    }
  });

  it('starts no session when released before the model finished loading', async () => {
    let resolveAvailability: (value: Availability) => void = () => {};
    mockReadAvailability.mockReturnValue(
      new Promise<Availability>((resolve) => {
        resolveAvailability = resolve;
      })
    );
    const onEnd = jest.fn();
    const controller = createRecognitionController();
    controller.press(host({ onEnd }));
    controller.release();
    resolveAvailability(READY_LOCAL);
    await flush();

    expect(onEnd).toHaveBeenCalledWith({ kind: 'tooShort' });
    expect(mockCreateLocal).not.toHaveBeenCalled();
    expect(mockLocal.start).not.toHaveBeenCalled();
  });

  it('shows interim text while listening and delivers the final text on release', async () => {
    const onLiveText = jest.fn();
    const onEnd = jest.fn();
    const controller = createRecognitionController();
    controller.press(host({ onLiveText, onEnd }));
    await flush();
    mockLocal.emit('start');

    mockLocal.emit('result', { results: [{ transcript: 'hello' }], isFinal: false });
    expect(onLiveText).toHaveBeenLastCalledWith('hello');

    mockLocal.emit('result', { results: [{ transcript: 'hello world' }], isFinal: true });
    expect(onLiveText).toHaveBeenLastCalledWith('hello world');

    controller.release();
    expect(mockLocal.stop).toHaveBeenCalled();

    mockLocal.emit('end');
    expect(onEnd).toHaveBeenCalledWith({ kind: 'text', text: 'hello world' });
  });
});

describe('createRecognitionController with the system recognizer', () => {
  it('keeps the system path: permissions from the speech module and an on-device start', async () => {
    mockReadAvailability.mockResolvedValue(READY_SYSTEM);
    const controller = createRecognitionController();
    controller.press(host());
    await flush();

    expect(mockPermissions.getPermissionsAsync).toHaveBeenCalled();
    expect(mockPermissions.getMicrophonePermissionsAsync).not.toHaveBeenCalled();
    expect(mockCreateLocal).not.toHaveBeenCalled();
    expect(mockSystem.start).toHaveBeenCalledWith(
      expect.objectContaining({
        lang: 'en-US',
        requiresOnDeviceRecognition: true,
        interimResults: true,
      })
    );
    controller.dispose();
  });

  it('uses the 6000 ms default finish timeout when the recognizer does not set one', async () => {
    jest.useFakeTimers();
    try {
      mockReadAvailability.mockResolvedValue(READY_SYSTEM);
      const onEnd = jest.fn();
      const controller = createRecognitionController();
      controller.press(host({ onEnd }));
      await flush();
      mockSystem.emit('start');
      controller.release();

      jest.advanceTimersByTime(VOICE_FINISH_TIMEOUT_MS);

      expect(mockSystem.abort).toHaveBeenCalledTimes(1);
      expect(onEnd).toHaveBeenCalledTimes(1);
    } finally {
      jest.useRealTimers();
    }
  });
});
