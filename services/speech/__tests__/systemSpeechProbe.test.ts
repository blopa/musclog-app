import { AppState, Platform } from 'react-native';

import { loadSpeechModule } from '@/services/speech/speechModule';
import {
  getSystemSpeechProbe,
  refreshSystemSpeechProbe,
  resetSystemSpeechProbeForTests,
  subscribeSystemSpeechProbe,
} from '@/services/speech/systemSpeechProbe';

jest.mock('@/services/speech/speechModule', () => ({ loadSpeechModule: jest.fn() }));
jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));

type SpeechStub = {
  isRecognitionAvailable: jest.Mock;
  supportsOnDeviceRecognition: jest.Mock;
  getSupportedLocales: jest.Mock;
};

const mockedLoad = loadSpeechModule as jest.Mock;
const platform = Platform as unknown as { OS: string };

function speechStub(overrides: Partial<SpeechStub> = {}): SpeechStub {
  return {
    isRecognitionAvailable: jest.fn(() => true),
    supportsOnDeviceRecognition: jest.fn(() => true),
    getSupportedLocales: jest.fn(async () => ({ installedLocales: ['en-US'] })),
    ...overrides,
  };
}

function useSpeech(stub: SpeechStub): void {
  mockedLoad.mockReturnValue(stub);
}

describe('systemSpeechProbe', () => {
  let appStateListener: ((state: string) => void) | null;
  let removeAppState: jest.Mock;

  beforeEach(() => {
    jest.useFakeTimers({ now: new Date('2026-12-02T10:00:00Z') });
    mockedLoad.mockReset();
    platform.OS = 'ios';
    appStateListener = null;
    removeAppState = jest.fn();
    jest.spyOn(AppState, 'addEventListener').mockImplementation(((
      _event: string,
      listener: (state: string) => void
    ) => {
      appStateListener = listener;

      return { remove: removeAppState };
    }) as never);
    resetSystemSpeechProbeForTests();
  });

  afterEach(() => {
    resetSystemSpeechProbeForTests();
    jest.restoreAllMocks();
    jest.useRealTimers();
  });

  it('reads the probe once synchronously on first access, with language still unknown', () => {
    const stub = speechStub({ isRecognitionAvailable: jest.fn(() => false) });
    useSpeech(stub);

    expect(getSystemSpeechProbe('en')).toEqual({
      serviceAvailable: false,
      onDevice: true,
      languageInstalled: null,
    });
    getSystemSpeechProbe('en');
    expect(stub.isRecognitionAvailable).toHaveBeenCalledTimes(1);
  });

  it('takes on-device support from the Android API and always reports it on iOS', () => {
    const android = speechStub({ supportsOnDeviceRecognition: jest.fn(() => false) });
    platform.OS = 'android';
    useSpeech(android);
    expect(getSystemSpeechProbe('en')?.onDevice).toBe(false);

    resetSystemSpeechProbeForTests();
    const ios = speechStub({ supportsOnDeviceRecognition: jest.fn(() => false) });
    platform.OS = 'ios';
    useSpeech(ios);
    expect(getSystemSpeechProbe('en')?.onDevice).toBe(true);
    expect(ios.supportsOnDeviceRecognition).not.toHaveBeenCalled();
  });

  it('returns null on web and on other platforms without touching the module', () => {
    platform.OS = 'web';
    useSpeech(speechStub());

    expect(getSystemSpeechProbe('en')).toBeNull();
    expect(mockedLoad).not.toHaveBeenCalled();
  });

  it('returns null when the speech module throws', () => {
    mockedLoad.mockImplementation(() => {
      throw new Error('native module missing');
    });

    expect(getSystemSpeechProbe('en')).toBeNull();
  });

  it('resolves the installed language on refresh, matching by language subtag', async () => {
    useSpeech(
      speechStub({ getSupportedLocales: jest.fn(async () => ({ installedLocales: ['en-US'] })) })
    );
    getSystemSpeechProbe('en');

    await refreshSystemSpeechProbe();

    expect(getSystemSpeechProbe('en')?.languageInstalled).toBe(true);
  });

  it('reports the language as null when the installed list is empty', async () => {
    useSpeech(speechStub({ getSupportedLocales: jest.fn(async () => ({ installedLocales: [] })) }));

    await refreshSystemSpeechProbe();

    expect(getSystemSpeechProbe('nl')?.languageInstalled).toBeNull();
  });

  it('reports the language as null when reading the locales fails', async () => {
    useSpeech(
      speechStub({
        getSupportedLocales: jest.fn(async () => {
          throw new Error('denied');
        }),
      })
    );

    await refreshSystemSpeechProbe();

    expect(getSystemSpeechProbe('en')?.languageInstalled).toBeNull();
  });

  it('does not ask for languages when recognition is unavailable', async () => {
    const stub = speechStub({ isRecognitionAvailable: jest.fn(() => false) });
    useSpeech(stub);

    await refreshSystemSpeechProbe();

    expect(stub.getSupportedLocales).not.toHaveBeenCalled();
    expect(getSystemSpeechProbe('en')?.serviceAvailable).toBe(false);
  });

  it('skips a refresh inside the two second window unless forced', async () => {
    const stub = speechStub();
    useSpeech(stub);

    await refreshSystemSpeechProbe();
    jest.advanceTimersByTime(1000);
    await refreshSystemSpeechProbe();
    expect(stub.isRecognitionAvailable).toHaveBeenCalledTimes(1);

    await refreshSystemSpeechProbe(true);
    expect(stub.isRecognitionAvailable).toHaveBeenCalledTimes(2);

    jest.advanceTimersByTime(2000);
    await refreshSystemSpeechProbe();
    expect(stub.isRecognitionAvailable).toHaveBeenCalledTimes(3);
  });

  it('shares one in-flight refresh between concurrent callers', async () => {
    const stub = speechStub();
    useSpeech(stub);

    const first = refreshSystemSpeechProbe(true);
    const second = refreshSystemSpeechProbe(true);

    expect(second).toBe(first);
    await first;
    expect(stub.isRecognitionAvailable).toHaveBeenCalledTimes(1);
  });

  it('checks a different language from the cached list inside the refresh window', async () => {
    platform.OS = 'android';
    const stub = speechStub();
    useSpeech(stub);

    await refreshSystemSpeechProbe();
    jest.advanceTimersByTime(500);
    await refreshSystemSpeechProbe();

    expect(getSystemSpeechProbe('nl-NL')?.languageInstalled).toBe(false);
    expect(getSystemSpeechProbe('en-US')?.languageInstalled).toBe(true);
    expect(stub.getSupportedLocales).toHaveBeenCalledTimes(1);
  });

  it('answers both languages correctly when they share an Android probe', async () => {
    platform.OS = 'android';
    const stub = speechStub();
    useSpeech(stub);

    const dutch = refreshSystemSpeechProbe(true);
    const english = refreshSystemSpeechProbe(true);
    await Promise.all([dutch, english]);

    expect(getSystemSpeechProbe('nl-NL')?.languageInstalled).toBe(false);
    expect(getSystemSpeechProbe('en-US')?.languageInstalled).toBe(true);
    expect(stub.getSupportedLocales).toHaveBeenCalledTimes(1);
  });

  it('checks again when Android speech becomes available after an unavailable probe', async () => {
    platform.OS = 'android';
    const stub = speechStub({ isRecognitionAvailable: jest.fn(() => false) });
    useSpeech(stub);

    await refreshSystemSpeechProbe(true);
    expect(getSystemSpeechProbe('en')?.serviceAvailable).toBe(false);

    stub.isRecognitionAvailable.mockReturnValue(true);
    await refreshSystemSpeechProbe(true);
    expect(getSystemSpeechProbe('en')).toEqual({
      serviceAvailable: true,
      onDevice: true,
      languageInstalled: true,
    });
    expect(stub.getSupportedLocales).toHaveBeenCalledTimes(1);
  });

  it('keeps the snapshot object and stays silent when a refresh changes nothing', async () => {
    useSpeech(speechStub({ isRecognitionAvailable: jest.fn(() => false) }));
    const listener = jest.fn();
    subscribeSystemSpeechProbe(listener);

    await refreshSystemSpeechProbe(true);
    const first = getSystemSpeechProbe('en');
    const notifications = listener.mock.calls.length;

    await refreshSystemSpeechProbe(true);

    expect(getSystemSpeechProbe('en')).toBe(first);
    expect(listener).toHaveBeenCalledTimes(notifications);
  });

  it('notifies subscribers when the availability really changes', async () => {
    const stub = speechStub();
    useSpeech(stub);
    const listener = jest.fn();
    subscribeSystemSpeechProbe(listener);

    await refreshSystemSpeechProbe(true);
    const before = listener.mock.calls.length;
    stub.isRecognitionAvailable.mockReturnValue(false);
    await refreshSystemSpeechProbe(true);

    expect(listener.mock.calls.length).toBeGreaterThan(before);
    expect(getSystemSpeechProbe('en')?.serviceAvailable).toBe(false);
  });

  it('refreshes the installed languages when the app becomes active', async () => {
    const stub = speechStub({
      getSupportedLocales: jest.fn(async () => ({ installedLocales: ['de-DE'] })),
    });
    useSpeech(stub);
    subscribeSystemSpeechProbe(() => undefined);
    await refreshSystemSpeechProbe(true);
    expect(getSystemSpeechProbe('en')?.languageInstalled).toBe(false);

    stub.getSupportedLocales.mockResolvedValue({ installedLocales: ['de-DE', 'en-US'] });
    appStateListener?.('active');
    await jest.advanceTimersByTimeAsync(0);

    expect(stub.getSupportedLocales).toHaveBeenCalledTimes(2);
    expect(getSystemSpeechProbe('en')?.languageInstalled).toBe(true);
  });

  it('ignores background app state changes', async () => {
    const stub = speechStub();
    useSpeech(stub);
    subscribeSystemSpeechProbe(() => undefined);

    appStateListener?.('background');
    await jest.advanceTimersByTimeAsync(0);

    expect(stub.isRecognitionAvailable).not.toHaveBeenCalled();
  });

  it('stops notifying a listener after it unsubscribes', async () => {
    const stub = speechStub();
    useSpeech(stub);
    const listener = jest.fn();
    const unsubscribe = subscribeSystemSpeechProbe(listener);

    unsubscribe();
    stub.isRecognitionAvailable.mockReturnValue(false);
    await refreshSystemSpeechProbe(true);

    expect(listener).not.toHaveBeenCalled();
  });
});
