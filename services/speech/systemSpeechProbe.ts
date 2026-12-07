import { AppState, Platform } from 'react-native';

import { loadSpeechModule } from '@/services/speech/speechModule';
import { createListeners } from '@/utils/createListeners';
import { handleError } from '@/utils/handleError';
import { systemLocaleInstalled, type SystemSpeechProbe } from '@/utils/speechAvailability';

const REFRESH_MIN_INTERVAL_MS = 2000;
type SystemSpeechCapabilities = Omit<SystemSpeechProbe, 'languageInstalled'>;

let capabilities: SystemSpeechCapabilities | null = null;
let installedLocales: readonly string[] = [];
let hasRead = false;
let lastRefreshAt = 0;
let inFlight: Promise<void> | null = null;
let appStateSubscription: { remove: () => void } | null = null;

// useSyncExternalStore needs a stable snapshot when the answer has not changed.
const snapshots = new Map<boolean | null, SystemSpeechProbe>();
const { subscribe: subscribeListeners, notify } = createListeners();

function readSynchronously(): SystemSpeechCapabilities | null {
  if (Platform.OS !== 'ios' && Platform.OS !== 'android') {
    return null;
  }

  try {
    const speech = loadSpeechModule();

    return {
      serviceAvailable: Boolean(speech.isRecognitionAvailable()),
      onDevice: Platform.OS === 'android' ? Boolean(speech.supportsOnDeviceRecognition()) : true,
    };
  } catch {
    return null;
  }
}

// The native query returns a device-wide list, so no locale owns the shared refresh.
async function readInstalledLocales(): Promise<readonly string[]> {
  try {
    const result = await loadSpeechModule().getSupportedLocales({});

    return [...new Set(result.installedLocales)].sort();
  } catch {
    return [];
  }
}

function publish(next: SystemSpeechCapabilities | null, locales: readonly string[]): void {
  const capabilitiesChanged =
    capabilities?.serviceAvailable !== next?.serviceAvailable ||
    capabilities?.onDevice !== next?.onDevice;
  const localesChanged =
    locales.length !== installedLocales.length ||
    locales.some((locale, index) => locale !== installedLocales[index]);

  if (capabilitiesChanged) {
    capabilities = next;
    snapshots.clear();
  }

  if (localesChanged) {
    installedLocales = locales;
  }

  if (capabilitiesChanged || localesChanged) {
    notify();
  }
}

export function getSystemSpeechProbe(locale: string): SystemSpeechProbe | null {
  if (!hasRead) {
    hasRead = true;
    capabilities = readSynchronously();
  }

  if (!capabilities) {
    return null;
  }

  const languageInstalled = systemLocaleInstalled(installedLocales, locale);
  const cached = snapshots.get(languageInstalled);
  if (cached) {
    return cached;
  }

  const snapshot = { ...capabilities, languageInstalled };
  snapshots.set(languageInstalled, snapshot);

  return snapshot;
}

export function refreshSystemSpeechProbe(force = false): Promise<void> {
  if (inFlight) {
    return inFlight;
  }

  if (!force && Date.now() - lastRefreshAt < REFRESH_MIN_INTERVAL_MS) {
    return Promise.resolve();
  }

  lastRefreshAt = Date.now();
  inFlight = Promise.resolve()
    .then(async () => {
      hasRead = true;
      const base = readSynchronously();
      const locales = base?.serviceAvailable && base.onDevice ? await readInstalledLocales() : [];
      publish(base, locales);
    })
    .catch((error: unknown) => {
      void handleError(error, 'speech.systemProbe', { showSnackbar: false });
    })
    .finally(() => {
      inFlight = null;
    });

  return inFlight;
}

export function subscribeSystemSpeechProbe(listener: () => void): () => void {
  const unsubscribe = subscribeListeners(listener);
  if (!appStateSubscription) {
    appStateSubscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        void refreshSystemSpeechProbe(true);
      }
    });
  }

  return unsubscribe;
}

export function resetSystemSpeechProbeForTests(): void {
  capabilities = null;
  installedLocales = [];
  snapshots.clear();
  hasRead = false;
  lastRefreshAt = 0;
  inFlight = null;
  appStateSubscription?.remove();
  appStateSubscription = null;
}
