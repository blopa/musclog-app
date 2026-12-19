/**
 * @jest-environment jsdom
 */

import { act, renderHook } from '@testing-library/react';
import { Platform } from 'react-native';

import { type HoldToTranscribe, useHoldToTranscribe } from '@/hooks/useHoldToTranscribe';
import { acceptBrowserVoice, browserVoiceBlocker } from '@/utils/browserVoice';
import { handleError } from '@/utils/handleError';
import {
  MAX_LOCKED_SILENT_RESTARTS,
  MIN_VOICE_HOLD_MS,
  VOICE_FINISH_TIMEOUT_MS,
} from '@/utils/voiceInput';
import { VOICE_LEVEL_INTERVAL_MS } from '@/utils/voiceLevel';

const mockShowSnackbar = jest.fn();

jest.mock('react-native', () => ({ Platform: { OS: 'android', Version: 34 } }));

jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn().mockResolvedValue(undefined),
  performAndroidHapticsAsync: jest.fn().mockResolvedValue(undefined),
  ImpactFeedbackStyle: { Light: 'light', Medium: 'medium' },
  AndroidHaptics: { Virtual_Key: 'virtual-key', Context_Click: 'context-click' },
}));

jest.mock('@/context/SnackbarContext', () => ({
  useSnackbar: () => ({ showSnackbar: mockShowSnackbar }),
}));

jest.mock('@/services/speech/speechAvailabilityService', () => ({
  readSpeechAvailability: jest
    .fn()
    .mockResolvedValue({ readiness: 'ready', provider: 'system', model: null, reason: null }),
}));

jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));

jest.mock('@/utils/browserVoice', () => ({
  acceptBrowserVoice: jest.fn(),
  browserVoiceBlocker: jest.fn(),
}));

jest.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string) => key,
    i18n: { resolvedLanguage: 'pt-BR', language: 'pt-BR' },
  }),
}));

jest.mock('expo-speech-recognition', () => {
  const listeners: Record<string, { fn: (payload?: unknown) => void; removed: boolean }[]> = {};
  const addListener = jest.fn((name: string, fn: (payload?: unknown) => void) => {
    const entry = { fn, removed: false };
    (listeners[name] ??= []).push(entry);
    return {
      remove: () => {
        entry.removed = true;
      },
    };
  });
  const speech = {
    addListener,
    getPermissionsAsync: jest.fn(),
    requestPermissionsAsync: jest.fn(),
    isRecognitionAvailable: jest.fn(),
    supportsOnDeviceRecognition: jest.fn(),
    start: jest.fn(),
    stop: jest.fn(),
    abort: jest.fn(),
    androidTriggerOfflineModelDownload: jest.fn(),
  };
  return {
    ExpoSpeechRecognitionModule: speech,
    __emit: (name: string, payload?: unknown) => {
      (listeners[name] ?? []).filter((l) => !l.removed).forEach((l) => l.fn(payload));
    },
    __activeListenerCount: () =>
      Object.values(listeners).reduce((n, list) => n + list.filter((l) => !l.removed).length, 0),
    __resetListeners: () => {
      Object.keys(listeners).forEach((key) => delete listeners[key]);
    },
  };
});

const speechMock = require('expo-speech-recognition') as {
  ExpoSpeechRecognitionModule: Record<string, jest.Mock>;
  __emit: (name: string, payload?: unknown) => void;
  __activeListenerCount: () => number;
  __resetListeners: () => void;
};
const speech = speechMock.ExpoSpeechRecognitionModule;
const emit = speechMock.__emit;
const handleErrorMock = handleError as jest.Mock;

const flush = async () => {
  await act(async () => {
    for (let tick = 0; tick < 8; tick += 1) {
      await Promise.resolve();
    }
  });
};

const setOS = (os: string) => {
  (Platform as { OS: string }).OS = os;
};

describe('useHoldToTranscribe', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.clearAllMocks();
    speechMock.__resetListeners();
    setOS('android');
    speech.getPermissionsAsync.mockResolvedValue({ granted: true, canAskAgain: true });
    speech.requestPermissionsAsync.mockResolvedValue({ granted: true, canAskAgain: true });
    speech.isRecognitionAvailable.mockReturnValue(true);
    speech.supportsOnDeviceRecognition.mockReturnValue(true);
  });
  afterEach(() => jest.useRealTimers());

  const pressAndStart = async (hook = renderHook(() => useHoldToTranscribe())) => {
    act(() => hook.result.current.onPressIn());
    await flush();
    return hook;
  };

  it('turns a hold into text', async () => {
    const hook = await pressAndStart();
    const { result } = hook;
    expect(speech.start).toHaveBeenCalledTimes(1);
    expect(speech.start).toHaveBeenCalledWith(
      expect.objectContaining({
        lang: 'pt-BR',
        continuous: true,
        interimResults: true,
        requiresOnDeviceRecognition: true,
      })
    );
    expect(result.current.phase).toBe('preparing');

    act(() => emit('start'));
    expect(result.current.phase).toBe('listening');

    act(() => emit('result', { isFinal: false, results: [{ transcript: 'bom' }] }));
    expect(result.current.liveText).toBe('bom');
    act(() => emit('result', { isFinal: true, results: [{ transcript: 'bom dia' }] }));
    expect(result.current.liveText).toBe('bom dia');

    act(() => {
      jest.advanceTimersByTime(MIN_VOICE_HOLD_MS + 100);
      result.current.onPressOut();
    });
    expect(speech.stop).toHaveBeenCalled();
    expect(result.current.phase).toBe('finishing');

    act(() => emit('end'));
    expect(result.current.phase).toBe('idle');
    expect(result.current.liveText).toBe('');
    expect(result.current.outcome).toEqual({ kind: 'text', text: 'bom dia' });
    expect(speechMock.__activeListenerCount()).toBe(0);

    act(() => result.current.dismissOutcome());
    expect(result.current.outcome).toBeNull();
  });

  it('keeps receiving and combines final speech segments after release', async () => {
    const { result } = await pressAndStart();
    act(() => emit('start'));
    act(() => emit('result', { isFinal: false, results: [{ transcript: 'I want to' }] }));
    expect(result.current.liveText).toBe('I want to');

    act(() => {
      jest.advanceTimersByTime(MIN_VOICE_HOLD_MS + 100);
      result.current.onPressOut();
    });
    expect(result.current.phase).toBe('finishing');

    act(() =>
      emit('result', {
        isFinal: false,
        results: [{ transcript: 'I want to track a banana' }],
      })
    );
    act(() =>
      emit('result', {
        isFinal: true,
        results: [{ transcript: 'I want to track a banana' }],
      })
    );
    act(() => emit('result', { isFinal: true, results: [{ transcript: 'today' }] }));

    expect(result.current.phase).toBe('finishing');
    expect(result.current.outcome).toBeNull();

    act(() => emit('end'));

    expect(result.current.outcome).toEqual({
      kind: 'text',
      text: 'I want to track a banana today',
    });
    expect(result.current.phase).toBe('idle');
  });

  it('asks for permission once and tells the person to hold again', async () => {
    speech.getPermissionsAsync.mockResolvedValue({ granted: false, canAskAgain: true });
    const { result } = await pressAndStart();
    expect(speech.requestPermissionsAsync).toHaveBeenCalled();
    expect(mockShowSnackbar).toHaveBeenCalledWith('success', 'voiceInput.holdHint');
    expect(speech.start).not.toHaveBeenCalled();
    expect(result.current.outcome).toBeNull();
    expect(result.current.phase).toBe('idle');
  });

  it('names the swipe up when the button is the camera', async () => {
    speech.getPermissionsAsync.mockResolvedValue({ granted: false, canAskAgain: true });

    await pressAndStart(renderHook(() => useHoldToTranscribe({ viaCamera: true })));

    expect(mockShowSnackbar).toHaveBeenCalledWith('success', 'voiceInput.holdHintCamera');
  });

  it('reports a refused permission', async () => {
    speech.getPermissionsAsync.mockResolvedValue({ granted: false, canAskAgain: true });
    speech.requestPermissionsAsync.mockResolvedValue({ granted: false, canAskAgain: true });
    const { result } = await pressAndStart();
    expect(result.current.outcome).toEqual({ kind: 'failure', failure: 'permission' });
  });

  it('does not ask again when the system will not show the dialog', async () => {
    speech.getPermissionsAsync.mockResolvedValue({ granted: false, canAskAgain: false });
    const { result } = await pressAndStart();
    expect(speech.requestPermissionsAsync).not.toHaveBeenCalled();
    expect(result.current.outcome).toEqual({ kind: 'failure', failure: 'permission' });
  });

  it('needs the on-device recognizer on Android but does not ask iOS', async () => {
    speech.supportsOnDeviceRecognition.mockReturnValue(false);
    const android = await pressAndStart();
    expect(speech.start).not.toHaveBeenCalled();
    expect(android.result.current.outcome).toEqual({ kind: 'failure', failure: 'unavailable' });
    android.unmount();

    setOS('ios');
    const ios = await pressAndStart();
    expect(speech.start).toHaveBeenCalledTimes(1);
    expect(ios.result.current.phase).toBe('preparing');
  });

  it('reports unavailable recognition on both platforms', async () => {
    speech.isRecognitionAvailable.mockReturnValue(false);
    for (const os of ['android', 'ios']) {
      setOS(os);
      const hook = await pressAndStart();
      expect(hook.result.current.outcome).toEqual({ kind: 'failure', failure: 'unavailable' });
      hook.unmount();
    }

    expect(speech.start).not.toHaveBeenCalled();
  });

  it('stops only once the recognizer reported start when let go early', async () => {
    const { result } = await pressAndStart();
    expect(speech.start).toHaveBeenCalledTimes(1);

    act(() => result.current.onPressOut());
    expect(speech.stop).not.toHaveBeenCalled();

    act(() => emit('start'));
    expect(speech.stop).toHaveBeenCalledTimes(1);
  });

  it('never starts when let go while the permission check is pending', async () => {
    let resolvePermission: (value: { granted: boolean; canAskAgain: boolean }) => void = () => {};

    speech.getPermissionsAsync.mockReturnValue(
      new Promise((resolve) => {
        resolvePermission = resolve;
      })
    );
    const { result } = renderHook(() => useHoldToTranscribe());
    act(() => result.current.onPressIn());
    act(() => result.current.onPressOut());

    resolvePermission({ granted: true, canAskAgain: true });
    await flush();

    expect(speech.start).not.toHaveBeenCalled();
    expect(mockShowSnackbar).toHaveBeenCalledWith('success', 'voiceInput.holdHint');
    expect(result.current.phase).toBe('idle');
  });

  it('names a missing language, and nothing heard after a long hold', async () => {
    const first = await pressAndStart();
    act(() => emit('start'));
    act(() => emit('error', { error: 'language-not-supported' }));
    act(() => {
      first.result.current.onPressOut();
      emit('end');
    });
    expect(first.result.current.outcome).toEqual({ kind: 'failure', failure: 'languageMissing' });
    first.unmount();
    speechMock.__resetListeners();

    const second = await pressAndStart();
    act(() => emit('start'));
    act(() => {
      jest.advanceTimersByTime(MIN_VOICE_HOLD_MS + 500);
      second.result.current.onPressOut();
    });
    act(() => emit('error', { error: 'aborted' }));
    act(() => emit('end'));
    expect(second.result.current.outcome).toEqual({ kind: 'failure', failure: 'nothingHeard' });
  });

  it('turns a quick tap that reached start into a hint', async () => {
    const { result } = await pressAndStart();
    act(() => emit('start'));
    act(() => result.current.onPressOut());
    act(() => emit('end'));
    expect(mockShowSnackbar).toHaveBeenCalledWith('success', 'voiceInput.holdHint');
    expect(result.current.outcome).toBeNull();
    expect(result.current.phase).toBe('idle');
  });

  it('keeps the text heard before an error', async () => {
    const { result } = await pressAndStart();
    act(() => emit('start'));
    act(() => emit('result', { isFinal: true, results: [{ transcript: 'oi' }] }));
    act(() => emit('error', { error: 'interrupted' }));
    act(() => {
      jest.advanceTimersByTime(MIN_VOICE_HOLD_MS + 100);
      result.current.onPressOut();
    });
    act(() => emit('end'));
    expect(result.current.outcome).toEqual({ kind: 'text', text: 'oi' });
    expect(handleErrorMock).not.toHaveBeenCalled();
  });

  it('reports an unexpected failure by its code only', async () => {
    const { result } = await pressAndStart();
    act(() => emit('start'));
    act(() => {
      jest.advanceTimersByTime(MIN_VOICE_HOLD_MS + 500);
      result.current.onPressOut();
    });
    act(() => emit('error', { error: 'client' }));
    act(() => emit('end'));

    expect(result.current.outcome).toEqual({ kind: 'failure', failure: 'failed' });
    expect(handleErrorMock).toHaveBeenCalledTimes(1);
    const [error, context] = handleErrorMock.mock.calls[0];
    expect(error).toBeInstanceOf(Error);
    expect((error as Error).message).toBe('speech-recognition-client');
    expect(context).toBe('voiceInput.recognition');
  });

  it('closes the hold when the recognizer never ends', async () => {
    const { result } = await pressAndStart();
    act(() => emit('start'));
    act(() => emit('result', { isFinal: true, results: [{ transcript: 'ola' }] }));
    act(() => {
      jest.advanceTimersByTime(MIN_VOICE_HOLD_MS + 100);
      result.current.onPressOut();
    });
    act(() => {
      jest.advanceTimersByTime(VOICE_FINISH_TIMEOUT_MS);
    });

    expect(result.current.outcome).toEqual({ kind: 'text', text: 'ola' });
    expect(speech.abort).toHaveBeenCalled();
    expect(speechMock.__activeListenerCount()).toBe(0);
    expect(result.current.phase).toBe('idle');
  });

  it('ignores a result that arrives after the finish timeout', async () => {
    const { result } = await pressAndStart();
    act(() => emit('start'));
    act(() => emit('result', { isFinal: true, results: [{ transcript: 'ola' }] }));
    act(() => {
      jest.advanceTimersByTime(MIN_VOICE_HOLD_MS + 100);
      result.current.onPressOut();
    });
    act(() => {
      jest.advanceTimersByTime(VOICE_FINISH_TIMEOUT_MS);
    });
    act(() => emit('result', { isFinal: true, results: [{ transcript: 'tarde demais' }] }));
    act(() => emit('end'));

    expect(result.current.outcome).toEqual({ kind: 'text', text: 'ola' });
    expect(result.current.liveText).toBe('');
  });

  it('aborts on unmount and ignores later events', async () => {
    const { result, unmount } = await pressAndStart();
    act(() => emit('start'));
    unmount();

    expect(speech.abort).toHaveBeenCalled();
    expect(speechMock.__activeListenerCount()).toBe(0);
    expect(() =>
      emit('result', { isFinal: true, results: [{ transcript: 'late' }] })
    ).not.toThrow();
    expect(result.current.liveText).toBe('');
  });

  it('keeps sessions to the instance that was pressed', async () => {
    const a = renderHook(() => useHoldToTranscribe());
    const b = renderHook(() => useHoldToTranscribe());
    act(() => a.result.current.onPressIn());
    await flush();

    expect(speech.addListener).toHaveBeenCalled();
    const callsAfterA = speech.addListener.mock.calls.length;
    act(() => emit('start'));
    act(() => emit('result', { isFinal: false, results: [{ transcript: 'x' }] }));
    expect(a.result.current.liveText).toBe('x');
    expect(b.result.current.phase).toBe('idle');
    expect(b.result.current.liveText).toBe('');
    expect(speech.addListener.mock.calls.length).toBe(callsAfterA);

    act(() => a.result.current.onPressIn());
    await flush();
    expect(speech.start).toHaveBeenCalledTimes(1);
  });

  describe('lock', () => {
    const lockedHold = async () => {
      const hook = await pressAndStart();
      act(() => emit('start'));
      act(() => hook.result.current.lock());
      return hook;
    };

    it('keeps listening after the finger leaves, until the next press', async () => {
      const { result } = await lockedHold();
      act(() => result.current.onPressOut());
      expect(result.current.locked).toBe(true);
      expect(result.current.phase).toBe('listening');
      expect(speech.stop).not.toHaveBeenCalled();

      act(() => emit('result', { isFinal: true, results: [{ transcript: 'ola' }] }));
      act(() => result.current.onPressIn());
      expect(speech.stop).toHaveBeenCalledTimes(1);
      expect(result.current.phase).toBe('finishing');

      act(() => result.current.onPressOut());
      act(() => emit('end'));
      expect(result.current.outcome).toEqual({ kind: 'text', text: 'ola' });
      expect(result.current.locked).toBe(false);
    });

    it('starts a recognizer that ends by itself again, keeping the words', async () => {
      const { result } = await lockedHold();
      act(() => emit('result', { isFinal: false, results: [{ transcript: 'um' }] }));
      act(() => emit('end'));
      expect(speech.start).toHaveBeenCalledTimes(2);
      expect(result.current.phase).toBe('listening');

      act(() => emit('start'));
      act(() => emit('result', { isFinal: true, results: [{ transcript: 'dois' }] }));
      expect(result.current.liveText).toBe('um dois');
    });

    it('gives up after restarts that hear nothing', async () => {
      const { result } = await lockedHold();
      act(() => {
        jest.advanceTimersByTime(MIN_VOICE_HOLD_MS + 100);
      });
      for (let i = 0; i < MAX_LOCKED_SILENT_RESTARTS; i += 1) {
        act(() => emit('error', { error: 'no-speech' }));
        act(() => emit('end'));
      }

      expect(speech.start).toHaveBeenCalledTimes(MAX_LOCKED_SILENT_RESTARTS);
      expect(result.current.phase).toBe('idle');
      expect(result.current.outcome).toEqual({ kind: 'failure', failure: 'nothingHeard' });
    });

    it('does not restart after a real failure', async () => {
      const { result } = await lockedHold();
      act(() => emit('error', { error: 'not-allowed' }));
      act(() => emit('end'));
      expect(speech.start).toHaveBeenCalledTimes(1);
      expect(result.current.outcome).toEqual({ kind: 'failure', failure: 'permission' });
    });

    it('can be locked before the recognizer started', async () => {
      const { result } = renderHook(() => useHoldToTranscribe());
      act(() => result.current.onPressIn());
      act(() => result.current.lock());
      act(() => result.current.onPressOut());
      await flush();
      act(() => emit('start'));
      expect(result.current.phase).toBe('listening');
      expect(speech.stop).not.toHaveBeenCalled();
    });
  });

  describe('auto send', () => {
    const startedHold = async (autoSendSeconds?: number) => {
      const hook = await pressAndStart(
        renderHook(() => useHoldToTranscribe({ autoSendSeconds: autoSendSeconds ?? 2 }))
      );
      act(() => emit('start'));
      return hook;
    };

    const lockedWithWords = async (words = 'ola') => {
      const hook = await startedHold();
      act(() => emit('result', { isFinal: false, results: [{ transcript: words }] }));
      act(() => hook.result.current.lock());
      return hook;
    };

    it('sends a locked hold once it has been quiet for the wait', async () => {
      const { result } = await lockedWithWords();
      act(() => {
        jest.advanceTimersByTime(1999);
      });
      expect(speech.stop).not.toHaveBeenCalled();

      act(() => {
        jest.advanceTimersByTime(1);
      });
      expect(speech.stop).toHaveBeenCalledTimes(1);
      expect(result.current.phase).toBe('finishing');

      act(() => emit('end'));
      expect(result.current.outcome).toEqual({ kind: 'text', text: 'ola' });
    });

    it('restarts the wait when new words arrive', async () => {
      const { result } = await lockedWithWords('two');
      act(() => {
        jest.advanceTimersByTime(1500);
      });
      act(() => emit('result', { isFinal: false, results: [{ transcript: 'two eggs' }] }));
      act(() => {
        jest.advanceTimersByTime(1500);
      });
      expect(speech.stop).not.toHaveBeenCalled();

      act(() => {
        jest.advanceTimersByTime(500);
      });
      expect(speech.stop).toHaveBeenCalledTimes(1);
      expect(result.current.phase).toBe('finishing');
    });

    it('does not restart the wait for a repeated identical result', async () => {
      const { result } = await lockedWithWords('two');
      act(() => {
        jest.advanceTimersByTime(1500);
      });
      act(() => emit('result', { isFinal: false, results: [{ transcript: 'two' }] }));
      act(() => {
        jest.advanceTimersByTime(500);
      });
      expect(speech.stop).toHaveBeenCalledTimes(1);
      expect(result.current.phase).toBe('finishing');
    });

    it('never sends a locked hold that heard no words', async () => {
      const hook = await startedHold();
      act(() => hook.result.current.lock());
      act(() => {
        jest.advanceTimersByTime(60000);
      });
      expect(speech.stop).not.toHaveBeenCalled();
      expect(hook.result.current.phase).toBe('listening');
    });

    it('never sends a hold the finger is still on', async () => {
      const hook = await startedHold();
      act(() => emit('result', { isFinal: false, results: [{ transcript: 'ola' }] }));
      act(() => {
        jest.advanceTimersByTime(60000);
      });
      expect(speech.stop).not.toHaveBeenCalled();
      expect(hook.result.current.phase).toBe('listening');
    });

    it('starts the wait at lock when the words came before it', async () => {
      const hook = await startedHold();
      act(() => emit('result', { isFinal: false, results: [{ transcript: 'ola' }] }));
      act(() => {
        jest.advanceTimersByTime(1500);
      });
      act(() => hook.result.current.lock());
      act(() => {
        jest.advanceTimersByTime(1999);
      });
      expect(speech.stop).not.toHaveBeenCalled();

      act(() => {
        jest.advanceTimersByTime(1);
      });
      expect(speech.stop).toHaveBeenCalledTimes(1);
    });

    it('never sends when the wait is 0', async () => {
      const hook = await pressAndStart(
        renderHook(() => useHoldToTranscribe({ autoSendSeconds: 0 }))
      );
      act(() => emit('start'));
      act(() => emit('result', { isFinal: false, results: [{ transcript: 'ola' }] }));
      act(() => hook.result.current.lock());
      act(() => {
        jest.advanceTimersByTime(60000);
      });
      expect(speech.stop).not.toHaveBeenCalled();
    });

    it('never sends when no wait is given', async () => {
      const hook = await pressAndStart(renderHook(() => useHoldToTranscribe()));
      act(() => emit('start'));
      act(() => emit('result', { isFinal: false, results: [{ transcript: 'ola' }] }));
      act(() => hook.result.current.lock());
      act(() => {
        jest.advanceTimersByTime(60000);
      });
      expect(speech.stop).not.toHaveBeenCalled();
    });

    it('stops only once when the person sends before the wait ends', async () => {
      const { result } = await lockedWithWords();
      act(() => result.current.onPressIn());
      expect(speech.stop).toHaveBeenCalledTimes(1);

      act(() => {
        jest.advanceTimersByTime(5000);
      });
      expect(speech.stop).toHaveBeenCalledTimes(1);
    });

    it('clears the wait on cancel', async () => {
      const { result } = await lockedWithWords();
      act(() => result.current.cancel());
      act(() => {
        jest.advanceTimersByTime(5000);
      });
      expect(speech.stop).not.toHaveBeenCalled();
    });

    it('keeps the running wait across a recognizer that restarts itself', async () => {
      const { result } = await lockedWithWords('um');
      act(() => {
        jest.advanceTimersByTime(1000);
      });
      act(() => emit('end'));
      expect(speech.start).toHaveBeenCalledTimes(2);

      act(() => {
        jest.advanceTimersByTime(1000);
      });
      expect(result.current.phase).toBe('finishing');

      act(() => emit('start'));
      expect(speech.stop).toHaveBeenCalledTimes(1);
      act(() => emit('end'));
      expect(result.current.outcome).toEqual({ kind: 'text', text: 'um' });
    });
  });

  describe('cancel', () => {
    it('throws the words away without an outcome or a hint', async () => {
      const onText = jest.fn(() => true);
      const hook = await pressAndStart(renderHook(() => useHoldToTranscribe({ onText })));
      act(() => emit('start'));
      act(() => emit('result', { isFinal: true, results: [{ transcript: 'ola' }] }));
      act(() => hook.result.current.cancel());
      act(() => hook.result.current.onPressOut());

      expect(speech.abort).toHaveBeenCalled();
      expect(speechMock.__activeListenerCount()).toBe(0);
      expect(hook.result.current.phase).toBe('idle');
      expect(hook.result.current.liveText).toBe('');
      expect(hook.result.current.outcome).toBeNull();
      expect(onText).not.toHaveBeenCalled();
      expect(mockShowSnackbar).not.toHaveBeenCalled();
    });

    it('ignores a cancelled permission check after a new hold starts', async () => {
      let resolveFirst: (value: { granted: boolean; canAskAgain: boolean }) => void = () => {};
      speech.getPermissionsAsync.mockReturnValueOnce(
        new Promise((resolve) => {
          resolveFirst = resolve;
        })
      );
      const { result } = renderHook(() => useHoldToTranscribe());
      act(() => result.current.onPressIn());
      await flush();
      act(() => result.current.cancel());
      act(() => result.current.onPressIn());
      await flush();
      act(() => emit('start'));

      resolveFirst({ granted: false, canAskAgain: false });
      await flush();
      expect(speech.start).toHaveBeenCalledTimes(1);
      expect(result.current.phase).toBe('listening');
      expect(result.current.outcome).toBeNull();
    });

    it('keeps a locked hold through the permission dialog, to report the answer', async () => {
      let answer: (value: { granted: boolean; canAskAgain: boolean }) => void = () => {};
      speech.getPermissionsAsync.mockResolvedValue({ granted: false, canAskAgain: true });
      speech.requestPermissionsAsync.mockReturnValueOnce(
        new Promise((resolve) => {
          answer = resolve;
        })
      );
      const { result } = renderHook(() => useHoldToTranscribe({ viaCamera: true }));
      act(() => result.current.onPressIn());
      act(() => result.current.lock());
      await flush();
      act(() => result.current.cancel());

      await act(async () => answer({ granted: true, canAskAgain: true }));

      expect(mockShowSnackbar).toHaveBeenCalledWith('success', 'voiceInput.holdHintCamera');
      expect(speech.start).not.toHaveBeenCalled();
      expect(result.current.locked).toBe(false);
      expect(result.current.phase).toBe('idle');
    });

    it('never starts a hold cancelled while it was preparing', async () => {
      const { result } = renderHook(() => useHoldToTranscribe());
      act(() => result.current.onPressIn());
      act(() => result.current.cancel());
      await flush();
      expect(speech.start).not.toHaveBeenCalled();
      expect(result.current.phase).toBe('idle');
    });
  });

  describe('level', () => {
    it('starts recognition asking for volume events on Android', async () => {
      await pressAndStart();
      expect(speech.start).toHaveBeenCalledWith(
        expect.objectContaining({
          volumeChangeEventOptions: { enabled: true, intervalMillis: VOICE_LEVEL_INTERVAL_MS },
        })
      );
    });

    it('turns volumechange into a level, and silence into zero', async () => {
      const { result } = await pressAndStart();
      act(() => emit('start'));

      act(() => emit('volumechange', { value: 10 }));
      expect(result.current.level.sample()).toBe(1);

      act(() => emit('volumechange', { value: -2 }));
      expect(result.current.level.sample()).toBe(0);
    });

    it('ignores a volume event once the hold is over', async () => {
      const { result } = await pressAndStart();
      act(() => emit('start'));
      act(() => {
        jest.advanceTimersByTime(MIN_VOICE_HOLD_MS + 100);
        result.current.onPressOut();
      });
      act(() => emit('end'));
      result.current.level.reset();

      act(() => emit('volumechange', { value: 10 }));
      expect(result.current.level.sample()).toBe(0);
    });

    it('keeps one meter across renders and resets it when a new hold starts', async () => {
      const hook = renderHook(() => useHoldToTranscribe());
      const first = hook.result.current.level;
      hook.rerender();
      expect(hook.result.current.level).toBe(first);

      first.push(0.9);
      await pressAndStart(hook);
      expect(hook.result.current.level).toBe(first);
      expect(first.sample()).toBe(0);
    });
  });

  describe('onText', () => {
    const speakAndRelease = async (result: { current: HoldToTranscribe }) => {
      act(() => result.current.onPressIn());
      await flush();
      act(() => emit('start'));
      act(() => emit('result', { isFinal: true, results: [{ transcript: 'bom dia' }] }));
      act(() => {
        jest.advanceTimersByTime(MIN_VOICE_HOLD_MS + 100);
        result.current.onPressOut();
      });
      act(() => emit('end'));
    };

    it('takes the transcript when the caller returns true, with no outcome shown', async () => {
      const onText = jest.fn(() => true);
      const { result } = renderHook(() => useHoldToTranscribe({ onText }));
      await speakAndRelease(result);

      expect(onText).toHaveBeenCalledWith('bom dia');
      expect(result.current.outcome).toBeNull();
      expect(result.current.phase).toBe('idle');
    });

    it('shows the transcript when the caller returns false', async () => {
      const onText = jest.fn(() => false);
      const { result } = renderHook(() => useHoldToTranscribe({ onText }));
      await speakAndRelease(result);

      expect(onText).toHaveBeenCalledWith('bom dia');
      expect(result.current.outcome).toEqual({ kind: 'text', text: 'bom dia' });
    });

    it('never calls onText for a failure', async () => {
      speech.getPermissionsAsync.mockResolvedValue({ granted: false, canAskAgain: false });
      const onText = jest.fn(() => true);
      const { result } = renderHook(() => useHoldToTranscribe({ onText }));
      act(() => result.current.onPressIn());
      await flush();

      expect(onText).not.toHaveBeenCalled();
      expect(result.current.outcome).toEqual({ kind: 'failure', failure: 'permission' });
    });
  });

  describe('downloadLanguage', () => {
    it('says when the model arrived or is scheduled', async () => {
      const { result } = renderHook(() => useHoldToTranscribe());
      speech.androidTriggerOfflineModelDownload.mockResolvedValueOnce({
        status: 'download_success',
      });
      await act(async () => result.current.downloadLanguage());
      expect(speech.androidTriggerOfflineModelDownload).toHaveBeenCalledWith({ locale: 'pt-BR' });
      expect(mockShowSnackbar).toHaveBeenCalledWith('success', 'voiceInput.downloadDone');

      mockShowSnackbar.mockClear();
      speech.androidTriggerOfflineModelDownload.mockResolvedValueOnce({
        status: 'download_scheduled',
      });
      await act(async () => result.current.downloadLanguage());
      expect(mockShowSnackbar).toHaveBeenCalledWith('success', 'voiceInput.downloadScheduled');

      mockShowSnackbar.mockClear();
      speech.androidTriggerOfflineModelDownload.mockResolvedValueOnce({ status: 'opened_dialog' });
      await act(async () => result.current.downloadLanguage());
      expect(mockShowSnackbar).not.toHaveBeenCalled();
    });

    it('reports a failed download and clears an open outcome', async () => {
      speech.getPermissionsAsync.mockResolvedValue({ granted: false, canAskAgain: false });
      const { result } = await pressAndStart();
      expect(result.current.outcome).not.toBeNull();

      const failure = new Error('boom');
      speech.androidTriggerOfflineModelDownload.mockRejectedValueOnce(failure);
      await act(async () => result.current.downloadLanguage());

      expect(result.current.outcome).toBeNull();
      expect(handleErrorMock).toHaveBeenCalledWith(failure, 'voiceInput.downloadLanguage', {
        snackbarMessage: 'voiceInput.downloadFailed',
        sendToSentry: true,
      });
    });

    it('tells the person about a recognizer refusal without reporting it', async () => {
      const { result } = renderHook(() => useHoldToTranscribe());
      const refusal = Object.assign(new Error('refused'), { code: 'error_5' });
      speech.androidTriggerOfflineModelDownload.mockRejectedValueOnce(refusal);
      await act(async () => result.current.downloadLanguage());

      expect(handleErrorMock).toHaveBeenCalledWith(refusal, 'voiceInput.downloadLanguage', {
        snackbarMessage: 'voiceInput.downloadFailed',
        sendToSentry: false,
      });
    });
  });
});

describe('useHoldToTranscribe on the web', () => {
  const browserBlocker = browserVoiceBlocker as jest.Mock;
  const accept = acceptBrowserVoice as jest.Mock;

  beforeEach(() => {
    jest.useFakeTimers();
    jest.clearAllMocks();
    speechMock.__resetListeners();
    setOS('web');
    speech.isRecognitionAvailable.mockReturnValue(true);
    speech.supportsOnDeviceRecognition.mockReturnValue(true);
  });
  afterEach(() => {
    setOS('android');
    jest.useRealTimers();
  });

  it('ends the hold with the blocker outcome and never starts recognition', async () => {
    browserBlocker.mockResolvedValue({ kind: 'failure', failure: 'browserNotice' });
    const { result } = renderHook(() => useHoldToTranscribe());

    act(() => result.current.onPressIn());
    await flush();

    expect(result.current.outcome).toEqual({ kind: 'failure', failure: 'browserNotice' });
    expect(result.current.phase).toBe('idle');
    expect(speech.start).not.toHaveBeenCalled();
  });

  it('starts recognition without asking the native permission when the blocker is null', async () => {
    browserBlocker.mockResolvedValue(null);
    const { result } = renderHook(() => useHoldToTranscribe());

    act(() => result.current.onPressIn());
    await flush();

    expect(speech.start).toHaveBeenCalledTimes(1);
    expect(speech.getPermissionsAsync).not.toHaveBeenCalled();
  });

  it('accepts the browser notice, clears the outcome and shows the hold hint', async () => {
    browserBlocker.mockResolvedValue({ kind: 'failure', failure: 'browserNotice' });
    const { result } = renderHook(() => useHoldToTranscribe());
    act(() => result.current.onPressIn());
    await flush();
    expect(result.current.outcome).not.toBeNull();

    await act(async () => {
      await result.current.allowBrowserRecognition();
    });

    expect(accept).toHaveBeenCalledTimes(1);
    expect(result.current.outcome).toBeNull();
    expect(mockShowSnackbar).toHaveBeenCalledWith('success', 'voiceInput.holdHint');
  });

  it('has no volume events on the web and shows recognized words as bursts', async () => {
    browserBlocker.mockResolvedValue(null);
    const { result } = renderHook(() => useHoldToTranscribe());
    act(() => result.current.onPressIn());
    await flush();

    expect(speech.start).toHaveBeenCalledWith(
      expect.objectContaining({
        volumeChangeEventOptions: { enabled: false, intervalMillis: VOICE_LEVEL_INTERVAL_MS },
      })
    );
    expect(speech.addListener.mock.calls.map(([name]) => name)).not.toContain('volumechange');

    act(() => emit('start'));
    act(() => emit('result', { isFinal: false, results: [{ transcript: 'two eggs' }] }));
    const burst = result.current.level.sample();
    expect(burst).toBeGreaterThan(0);

    act(() => emit('result', { isFinal: false, results: [{ transcript: 'two eggs' }] }));
    expect(result.current.level.sample()).toBeLessThan(burst);
  });

  it('does not start a session when let go while the blocker check is pending', async () => {
    let resolveBlocker: (value: null) => void = () => {};
    browserBlocker.mockReturnValue(
      new Promise((resolve) => {
        resolveBlocker = resolve;
      })
    );
    const { result } = renderHook(() => useHoldToTranscribe());

    act(() => result.current.onPressIn());
    act(() => result.current.onPressOut());

    resolveBlocker(null);
    await flush();

    expect(speech.start).not.toHaveBeenCalled();
    expect(result.current.phase).toBe('idle');
  });
});
