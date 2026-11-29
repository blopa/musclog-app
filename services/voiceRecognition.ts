/**
 * Imperative `expo-speech-recognition` session lifecycle: lazy native module loading, permission and
 * browser-notice preflight, recognizer listener wiring, locked-hold restarts, finish timeout, and
 * setup actions. React state lives in `hooks/useHoldToTranscribe.ts`.
 */
import * as Haptics from 'expo-haptics';
import type {
  ExpoSpeechRecognitionErrorEvent,
  ExpoSpeechRecognitionNativeEventMap,
  ExpoSpeechRecognitionResultEvent,
} from 'expo-speech-recognition';
import { Platform } from 'react-native';

import { acceptBrowserVoice, browserVoiceBlocker } from '@/utils/browserVoice';
import { handleError } from '@/utils/handleError';
import {
  applySpeechResult,
  commitInterim,
  EMPTY_TRANSCRIPT,
  shouldResumeLockedHold,
  type Transcript,
  transcriptText,
  VOICE_FINISH_TIMEOUT_MS,
  type VoiceFailure,
  voiceFailureForError,
  type VoiceOutcome,
  voiceOutcome,
} from '@/utils/voiceInput';
import {
  normalizeVoiceVolume,
  speechBurstLevel,
  VOICE_LEVEL_INTERVAL_MS,
  type VoiceLevelMeter,
} from '@/utils/voiceLevel';

export type SpeechModule =
  (typeof import('expo-speech-recognition'))['ExpoSpeechRecognitionModule'];

export type OfflineModelDownloadStatus =
  'download_success' | 'opened_dialog' | 'download_scheduled';

/**
 * The recognizer is loaded on the first hold, never at import: a bar that shows the camera, and
 * every Jest suite that renders the bar, never touches the native module.
 */
export function loadSpeechModule(): SpeechModule {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const mod: typeof import('expo-speech-recognition') = require('expo-speech-recognition');
  return mod.ExpoSpeechRecognitionModule;
}

/** One press of the button: when it happened and the recognition session it started, if any. */
type Hold = {
  pressedAt: number;
  releasedAt: number | null;
  locked: boolean;
  session: Session | null;
};

type Session = {
  speech: SpeechModule;
  transcript: Transcript;
  failure: VoiceFailure | null;
  /** The last error code, kept only to report an unexpected failure (never any speech). */
  errorCode: string | null;
  started: boolean;
  /** For a locked hold's restarts: what was heard when the recognizer last started. */
  textAtStart: string;
  silentRestarts: number;
  subscriptions: { remove: () => void }[];
  finishTimer: ReturnType<typeof setTimeout> | null;
};

/** Hook-owned state and UI callbacks wired into an imperative recognition session. */
type RecognitionSessionHost = {
  locale: string;
  level: VoiceLevelMeter;
  getCurrentHold: () => Hold | null;
  onPhaseChange: (phase: 'listening' | 'finishing') => void;
  onLiveText: (text: string) => void;
  onEnd: (result: VoiceOutcome) => void;
};

/**
 * Drops the session's listeners and timer and returns it; the caller decides what the hold became.
 */
function closeRecognitionSession(hold: Hold): Session | null {
  const { session } = hold;
  if (!session) {
    return null;
  }

  session.subscriptions.forEach((subscription) => subscription.remove());
  session.subscriptions = [];
  if (session.finishTimer) {
    clearTimeout(session.finishTimer);
    session.finishTimer = null;
  }

  hold.session = null;

  return session;
}

function finishRecognitionSession(session: Session, host: RecognitionSessionHost): void {
  const hold = host.getCurrentHold();
  if (hold?.session !== session) {
    return;
  }

  closeRecognitionSession(hold);
  const result = voiceOutcome({
    text: transcriptText(session.transcript),
    failure: session.failure,
    heldMs: (hold.releasedAt ?? Date.now()) - hold.pressedAt,
  });

  if (result.kind === 'failure' && result.failure === 'failed') {
    // Tags only: the code says which recognizer path failed; nothing that was said is sent.
    void handleError(
      new Error(`speech-recognition-${session.errorCode ?? 'unknown'}`),
      'voiceInput.recognition',
      { showSnackbar: false }
    );
  }

  host.onEnd(result);
}

/**
 * The recognizer did not end in time: the hold closes with what was heard. A result that arrives
 * after this is deliberately ignored, because the session's listeners are removed first.
 */
function abandonRecognitionSession(session: Session, host: RecognitionSessionHost): void {
  finishRecognitionSession(session, host);
  session.speech.abort();
}

/**
 * Starts continuous on-device (or browser on web) speech recognition for `hold` and wires events
 * to `host`.
 */
function startRecognitionSession(
  hold: Hold,
  speech: SpeechModule,
  host: RecognitionSessionHost
): void {
  const session: Session = {
    speech,
    transcript: EMPTY_TRANSCRIPT,
    failure: null,
    errorCode: null,
    started: false,
    textAtStart: '',
    silentRestarts: 0,
    subscriptions: [],
    finishTimer: null,
  };

  // A listener of a session that was closed, or of a hold that is over, does nothing.
  const isLive = () => host.getCurrentHold()?.session === session;
  // A browser reports no level: there the waveform shows recognized speech arriving instead.
  const measuresLevel = Platform.OS !== 'web';
  host.level.reset();

  const recognize = () =>
    speech.start({
      lang: host.locale,
      interimResults: true,
      // Keeps listening through pauses until the person lets go (Android 13+, iOS).
      continuous: true,
      requiresOnDeviceRecognition: true,
      addsPunctuation: true,
      maxAlternatives: 1,
      iosTaskHint: 'dictation',
      // Drives the overlay's waveform; the level is read on the device and goes nowhere else.
      volumeChangeEventOptions: {
        enabled: measuresLevel,
        intervalMillis: VOICE_LEVEL_INTERVAL_MS,
      },
    });

  // A recognizer ends by itself after a silence or a time limit. A locked hold goes on.
  const resume = (): boolean => {
    if (!hold.locked || hold.releasedAt !== null) {
      return false;
    }

    session.transcript = commitInterim(session.transcript);
    const heard = transcriptText(session.transcript);
    session.silentRestarts = heard === session.textAtStart ? session.silentRestarts + 1 : 0;
    if (!shouldResumeLockedHold(session)) {
      return false;
    }

    session.textAtStart = heard;
    session.failure = null;
    session.errorCode = null;
    session.started = false;
    try {
      recognize();
    } catch (error) {
      void handleError(error, 'voiceInput.resume', { showSnackbar: false });
      return false;
    }

    return true;
  };

  session.subscriptions = [
    speech.addListener('start', () => {
      if (!isLive()) {
        return;
      }

      session.started = true;
      // Let go before the recognizer was ready: stop now that it can be stopped.
      if (hold.releasedAt !== null) {
        speech.stop();
      } else {
        host.onPhaseChange('listening');
      }
    }),
    speech.addListener('result', (event: ExpoSpeechRecognitionResultEvent) => {
      if (!isLive()) {
        return;
      }

      const heard = transcriptText(session.transcript);
      session.transcript = applySpeechResult(session.transcript, {
        text: event.results[0]?.transcript ?? '',
        isFinal: event.isFinal,
      });
      const text = transcriptText(session.transcript);
      if (!measuresLevel) {
        host.level.push(speechBurstLevel(heard, text));
      }

      host.onLiveText(text);
    }),
    speech.addListener('error', (event: ExpoSpeechRecognitionErrorEvent) => {
      if (!isLive()) {
        return;
      }

      const failure = voiceFailureForError(event.error);
      if (failure) {
        session.failure = failure;
        session.errorCode = event.error;
      }
    }),
    speech.addListener('end', () => {
      if (isLive() && !resume()) {
        finishRecognitionSession(session, host);
      }
    }),
  ];
  if (measuresLevel) {
    session.subscriptions.push(
      speech.addListener(
        'volumechange',
        (event: ExpoSpeechRecognitionNativeEventMap['volumechange']) => {
          if (isLive()) {
            host.level.push(normalizeVoiceVolume(event.value));
          }
        }
      )
    );
  }

  hold.session = session;

  recognize();
  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
}

/**
 * Checks permission/browser notice and recognizer availability, then starts `hold`'s session if
 * it has not gone stale or been released while waiting.
 */
async function prepareRecognition(hold: Hold, host: RecognitionSessionHost): Promise<void> {
  // A hold that is no longer the current one (unmounted, or replaced) must not touch state after
  // an await. Read after EVERY await.
  const isStale = () => host.getCurrentHold() !== hold;

  try {
    const speech = loadSpeechModule();
    if (Platform.OS === 'web') {
      const blocker = await browserVoiceBlocker();
      if (isStale()) {
        return;
      }

      if (blocker) {
        host.onEnd(blocker);
        return;
      }
    } else {
      let permission = await speech.getPermissionsAsync();
      if (isStale()) {
        return;
      }

      if (!permission.granted) {
        if (!permission.canAskAgain) {
          host.onEnd({ kind: 'failure', failure: 'permission' });
          return;
        }

        permission = await speech.requestPermissionsAsync();
        if (isStale()) {
          return;
        }

        // The system dialog took the finger off the button, so this hold is over either way:
        // allowed, the person is told to hold again.
        host.onEnd(
          permission.granted ? { kind: 'tooShort' } : { kind: 'failure', failure: 'permission' }
        );
        return;
      }
    }

    if (
      !speech.isRecognitionAvailable() ||
      // Android's on-device recognizer can be missing (no speech services installed).
      // iOS answers per language when recognition starts (the patched module refuses a
      // language without an on-device model), so it is not asked here.
      (Platform.OS === 'android' && !speech.supportsOnDeviceRecognition())
    ) {
      host.onEnd({ kind: 'failure', failure: 'unavailable' });
      return;
    }

    // Unmounted, or another hold took over, while the checks ran.
    if (isStale()) {
      return;
    }

    if (hold.releasedAt !== null) {
      host.onEnd({ kind: 'tooShort' });
      return;
    }

    startRecognitionSession(hold, speech, host);
  } catch (error) {
    closeRecognitionSession(hold);

    void handleError(error, 'voiceInput.start', { showSnackbar: false });
    if (!isStale()) {
      host.onEnd({ kind: 'failure', failure: 'failed' });
    }
  }
}

/** The end of a hold's speaking: the recognizer is stopped and asked for its last result. */
function releaseRecognitionHold(hold: Hold, host: RecognitionSessionHost): void {
  hold.releasedAt = Date.now();
  const { session } = hold;
  if (!session) {
    // Still preparing: `prepareRecognition` sees the release and ends the hold.
    return;
  }

  host.onPhaseChange('finishing');
  if (session.started) {
    session.speech.stop();
  }

  session.finishTimer = setTimeout(() => {
    if (host.getCurrentHold()?.session === session) {
      abandonRecognitionSession(session, host);
    }
  }, VOICE_FINISH_TIMEOUT_MS);
}

/** Marks an active, unreleased hold as locked and triggers haptic confirmation. */
function lockRecognitionHold(hold: Hold): boolean {
  if (hold.locked || hold.releasedAt !== null) {
    return false;
  }

  hold.locked = true;
  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
  return true;
}

/** Aborts a cancelled hold's session and triggers haptic confirmation. */
function cancelRecognitionHold(hold: Hold): void {
  closeRecognitionSession(hold)?.speech.abort();
  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
}

/** UI callbacks for a hold. Session state and cleanup remain private to the controller. */
export type RecognitionHost = {
  locale: string;
  level: VoiceLevelMeter;
  onStart: () => void;
  onPhaseChange: (phase: 'listening' | 'finishing') => void;
  onLiveText: (text: string) => void;
  onEnd: (result: VoiceOutcome) => void;
};

/** Owns one hold at a time, including pending permission checks and recognizer cleanup. */
export function createRecognitionController() {
  let current: Hold | null = null;
  let sessionHost: RecognitionSessionHost | null = null;

  return {
    press(host: RecognitionHost): void {
      if (current) {
        if (current.locked && current.releasedAt === null && sessionHost) {
          releaseRecognitionHold(current, sessionHost);
        }

        return;
      }

      const hold: Hold = { pressedAt: Date.now(), releasedAt: null, locked: false, session: null };
      current = hold;
      sessionHost = {
        ...host,
        getCurrentHold: () => current,
        onEnd: (result) => {
          if (current !== hold) {
            return;
          }

          current = null;
          sessionHost = null;
          host.onEnd(result);
        },
      };
      host.onStart();
      void prepareRecognition(hold, sessionHost);
    },
    release(): void {
      if (current && !current.locked && current.releasedAt === null && sessionHost) {
        releaseRecognitionHold(current, sessionHost);
      }
    },
    lock(): boolean {
      return current ? lockRecognitionHold(current) : false;
    },
    cancel(): boolean {
      if (!current) {
        return false;
      }

      const hold = current;
      current = null;
      sessionHost = null;
      cancelRecognitionHold(hold);
      return true;
    },
    dispose(): void {
      const hold = current;
      current = null;
      sessionHost = null;
      if (hold) {
        closeRecognitionSession(hold)?.speech.abort();
      }
    },
  };
}

/** Android only: asks the system to download the speech model for `locale`. */
export async function triggerLanguageDownload(
  locale: string,
  errorMessage: string
): Promise<OfflineModelDownloadStatus | null> {
  try {
    const { status } = await loadSpeechModule().androidTriggerOfflineModelDownload({ locale });
    return status;
  } catch (error) {
    void handleError(error, 'voiceInput.downloadLanguage', {
      snackbarMessage: errorMessage,
    });
    return null;
  }
}

/** Web only: records acceptance of the browser speech-recognition notice. */
export async function acceptBrowserSpeechRecognition(): Promise<boolean> {
  try {
    await acceptBrowserVoice();
    return true;
  } catch (error) {
    void handleError(error, 'voiceInput.acceptBrowserNotice');
    return false;
  }
}
