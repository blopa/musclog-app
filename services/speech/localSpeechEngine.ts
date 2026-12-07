import { AppState } from 'react-native';

import { createLocalRecognizer, type SpeechRecognizer } from '@/services/speech/localRecognizer';
import { localSpeechRuntime } from '@/services/speech/localSpeechRuntime';
import { createPcmCapture } from '@/services/speech/pcmCapture';
import { resolveLocalSpeechModelPath } from '@/services/speech/speechAvailabilityService';

export const LOCAL_SPEECH_IDLE_RELEASE_MS = 30000;

let releaseTimer: ReturnType<typeof setTimeout> | null = null;
let activeSessions = 0;
let appStateSubscription: { remove: () => void } | null = null;

function cancelRelease(): void {
  if (!releaseTimer) {
    return;
  }

  clearTimeout(releaseTimer);
  releaseTimer = null;
}

function releaseNow(): void {
  cancelRelease();
  if (activeSessions === 0) {
    void localSpeechRuntime.release();
  }
}

function scheduleRelease(): void {
  cancelRelease();
  releaseTimer = setTimeout(releaseNow, LOCAL_SPEECH_IDLE_RELEASE_MS);
}

function watchAppState(): void {
  if (appStateSubscription) {
    return;
  }

  appStateSubscription = AppState.addEventListener('change', (state) => {
    if (state !== 'active') {
      releaseNow();
    }
  });
}

export function createLocalSpeechRecognizer(): SpeechRecognizer {
  watchAppState();
  const recognizer = createLocalRecognizer({
    runtime: localSpeechRuntime,
    capture: createPcmCapture(),
    resolveModelPath: resolveLocalSpeechModelPath,
    now: Date.now,
  });
  let counted = false;
  recognizer.addListener('end', () => {
    if (!counted) {
      return;
    }

    counted = false;
    activeSessions -= 1;
    scheduleRelease();
  });

  return {
    ...recognizer,
    start(options) {
      if (!counted) {
        counted = true;
        activeSessions += 1;
      }

      cancelRelease();
      recognizer.start(options);
    },
  };
}
