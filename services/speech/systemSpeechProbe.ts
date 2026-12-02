import { AppState, Platform } from 'react-native';

import { loadSpeechModule } from '@/services/speech/speechModule';
import { createListeners } from '@/utils/createListeners';
import { handleError } from '@/utils/handleError';
import { systemLocaleInstalled,type SystemSpeechProbe } from '@/utils/speechAvailability';

const REFRESH_MIN_INTERVAL_MS = 2000;

let snapshot: SystemSpeechProbe | null = null;
let hasRead = false;
let lastRefreshAt = 0;
let inFlight: Promise<void> | null = null;
let appStateSubscription: { remove: () => void } | null = null;

const { subscribe: subscribeListeners, notify } = createListeners();

function readSynchronously(): SystemSpeechProbe | null {
  if (Platform.OS !== 'ios' && Platform.OS !== 'android') {
    return null;
  }

  try {
    const speech = loadSpeechModule();

    return {
      serviceAvailable: Boolean(speech.isRecognitionAvailable()),
      onDevice: Platform.OS === 'android' ? Boolean(speech.supportsOnDeviceRecognition()) : true,
      languageInstalled: null,
    };
  } catch {
    return null;
  }
}

async function readLanguage(locale: string): Promise<boolean | null> {
  try {
    const { installedLocales } = await loadSpeechModule().getSupportedLocales({});

    return systemLocaleInstalled(installedLocales, locale);
  } catch {
    return null;
  }
}

function publish(next: SystemSpeechProbe | null): void {
  const unchanged =
    snapshot?.serviceAvailable === next?.serviceAvailable &&
    snapshot?.onDevice === next?.onDevice &&
    snapshot?.languageInstalled === next?.languageInstalled &&
    (snapshot === null) === (next === null);
  snapshot = next;
  if (!unchanged) {
    notify();
  }
}

export function getSystemSpeechProbe(): SystemSpeechProbe | null {
  if (!hasRead) {
    hasRead = true;
    snapshot = readSynchronously();
  }

  return snapshot;
}

export function refreshSystemSpeechProbe(locale: string, force = false): Promise<void> {
  if (inFlight) {
    return inFlight;
  }

  if (!force && Date.now() - lastRefreshAt < REFRESH_MIN_INTERVAL_MS) {
    return Promise.resolve();
  }

  lastRefreshAt = Date.now();
  inFlight = (async () => {
    try {
      hasRead = true;
      const base = readSynchronously();
      publish(base);
      if (base && base.serviceAvailable && base.onDevice) {
        publish({ ...base, languageInstalled: await readLanguage(locale) });
      }
    } catch (error) {
      void handleError(error, 'speech.systemProbe', { showSnackbar: false });
    } finally {
      inFlight = null;
    }
  })();

  return inFlight;
}

export function subscribeSystemSpeechProbe(listener: () => void, locale: () => string): () => void {
  const unsubscribe = subscribeListeners(listener);
  if (!appStateSubscription) {
    appStateSubscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        void refreshSystemSpeechProbe(locale(), true);
      }
    });
  }

  return () => {
    unsubscribe();
  };
}

export function resetSystemSpeechProbeForTests(): void {
  snapshot = null;
  hasRead = false;
  lastRefreshAt = 0;
  inFlight = null;
  appStateSubscription?.remove();
  appStateSubscription = null;
}
