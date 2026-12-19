import type {
  ExpoSpeechRecognitionErrorEvent,
  ExpoSpeechRecognitionNativeEventMap,
  ExpoSpeechRecognitionResultEvent,
} from 'expo-speech-recognition';
import { Platform } from 'react-native';

import type { SpeechRecognizer } from '@/services/speech/localRecognizer';
import { loadSpeechModule } from '@/services/speech/speechModule';
import { acceptBrowserVoice, browserVoiceBlocker } from '@/utils/browserVoice';
import { lightImpactHaptic, mediumImpactHaptic } from '@/utils/feedbackHaptics';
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

export type OfflineModelDownloadStatus =
  'download_success' | 'opened_dialog' | 'download_scheduled';

type Hold = {
  pressedAt: number;
  releasedAt: number | null;
  locked: boolean;
  askingPermission: boolean;
  session: Session | null;
};

type Session = {
  speech: SpeechRecognizer;
  transcript: Transcript;
  failure: VoiceFailure | null;
  errorCode: string | null;
  started: boolean;
  textAtStart: string;
  silentRestarts: number;
  subscriptions: { remove: () => void }[];
  finishTimer: ReturnType<typeof setTimeout> | null;
  silenceTimer: ReturnType<typeof setTimeout> | null;
};

type RecognitionSessionHost = {
  locale: string;
  autoSendMs: number;
  level: VoiceLevelMeter;
  getCurrentHold: () => Hold | null;
  onPhaseChange: (phase: 'listening' | 'finishing') => void;
  onLiveText: (text: string) => void;
  onEnd: (result: VoiceOutcome) => void;
};

function clearSilenceTimer(session: Session): void {
  if (!session.silenceTimer) {
    return;
  }

  clearTimeout(session.silenceTimer);
  session.silenceTimer = null;
}

function closeRecognitionSession(hold: Hold): Session | null {
  const { session } = hold;
  if (!session) {
    return null;
  }

  session.subscriptions.forEach((subscription) => subscription.remove());
  session.subscriptions = [];
  clearSilenceTimer(session);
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
    handleError(
      new Error(`speech-recognition-${session.errorCode ?? 'unknown'}`),
      'voiceInput.recognition',
      { showSnackbar: false }
    );
  }

  host.onEnd(result);
}

function abandonRecognitionSession(session: Session, host: RecognitionSessionHost): void {
  finishRecognitionSession(session, host);
  session.speech.abort();
}

/** Only a locked hold sends itself: a held one already ends when the finger lets go. */
function restartSilenceTimer(hold: Hold, host: RecognitionSessionHost): void {
  const { session } = hold;
  if (!session) {
    return;
  }

  clearSilenceTimer(session);
  const waitsForSilence =
    host.autoSendMs > 0 &&
    hold.locked &&
    hold.releasedAt === null &&
    transcriptText(session.transcript) !== '';
  if (!waitsForSilence) {
    return;
  }

  session.silenceTimer = setTimeout(() => {
    if (host.getCurrentHold() === hold && hold.session === session) {
      releaseRecognitionHold(hold, host);
    }
  }, host.autoSendMs);
}

function startRecognitionSession(
  hold: Hold,
  speech: SpeechRecognizer,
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
    silenceTimer: null,
  };

  const isLive = () => host.getCurrentHold()?.session === session;
  // A browser reports no level: there the waveform shows recognized speech arriving instead.
  const measuresLevel = Platform.OS !== 'web';
  host.level.reset();

  const recognize = () =>
    speech.start({
      lang: host.locale,
      interimResults: true,
      continuous: true,
      requiresOnDeviceRecognition: true,
      addsPunctuation: true,
      maxAlternatives: 1,
      iosTaskHint: 'dictation',
      volumeChangeEventOptions: {
        enabled: measuresLevel,
        intervalMillis: VOICE_LEVEL_INTERVAL_MS,
      },
    });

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
      handleError(error, 'voiceInput.resume', { showSnackbar: false });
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
      if (text !== heard) {
        restartSilenceTimer(hold, host);
      }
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
  lightImpactHaptic();
}

type RecognitionProvider = 'system' | 'local' | 'unavailable';

async function resolveRecognitionProvider(locale: string): Promise<RecognitionProvider> {
  try {
    const { readSpeechAvailability } =
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      require('@/services/speech/speechAvailabilityService') as typeof import('@/services/speech/speechAvailabilityService');
    const availability = await readSpeechAvailability(locale);
    if (availability.readiness !== 'ready') {
      return 'unavailable';
    }

    return availability.provider === 'local' ? 'local' : 'system';
  } catch (error) {
    handleError(error, 'voiceInput.provider', { showSnackbar: false });

    return 'system';
  }
}

function createLocalRecognizer(): SpeechRecognizer {
  return (
    require('@/services/speech/localSpeechEngine') as typeof import('@/services/speech/localSpeechEngine')
  ).createLocalSpeechRecognizer();
}

async function prepareRecognition(hold: Hold, host: RecognitionSessionHost): Promise<void> {
  const isStale = () => host.getCurrentHold() !== hold;

  try {
    const speech = loadSpeechModule();
    const provider = await resolveRecognitionProvider(host.locale);
    if (isStale()) {
      return;
    }

    if (provider === 'unavailable') {
      host.onEnd({ kind: 'failure', failure: 'unavailable' });
      return;
    }

    const useLocal = provider === 'local';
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
      let permission = await (useLocal
        ? speech.getMicrophonePermissionsAsync()
        : speech.getPermissionsAsync());
      if (isStale()) {
        return;
      }

      if (!permission.granted) {
        if (!permission.canAskAgain) {
          host.onEnd({ kind: 'failure', failure: 'permission' });
          return;
        }

        hold.askingPermission = true;
        permission = await (useLocal
          ? speech.requestMicrophonePermissionsAsync()
          : speech.requestPermissionsAsync());
        if (isStale()) {
          return;
        }

        host.onEnd(
          permission.granted ? { kind: 'tooShort' } : { kind: 'failure', failure: 'permission' }
        );
        return;
      }
    }

    if (
      !useLocal &&
      (!speech.isRecognitionAvailable() ||
        // Android's on-device recognizer can be missing (no speech services installed).
        // iOS answers per language when recognition starts (the patched module refuses a
        // language without an on-device model), so it is not asked here.
        (Platform.OS === 'android' && !speech.supportsOnDeviceRecognition()))
    ) {
      host.onEnd({ kind: 'failure', failure: 'unavailable' });
      return;
    }

    if (isStale()) {
      return;
    }

    if (hold.releasedAt !== null) {
      host.onEnd({ kind: 'tooShort' });
      return;
    }

    startRecognitionSession(hold, useLocal ? createLocalRecognizer() : speech, host);
  } catch (error) {
    closeRecognitionSession(hold);

    handleError(error, 'voiceInput.start', { showSnackbar: false });
    if (!isStale()) {
      host.onEnd({ kind: 'failure', failure: 'failed' });
    }
  }
}

function releaseRecognitionHold(hold: Hold, host: RecognitionSessionHost): void {
  hold.releasedAt = Date.now();
  const { session } = hold;
  if (!session) {
    return;
  }

  clearSilenceTimer(session);
  host.onPhaseChange('finishing');
  if (session.started) {
    session.speech.stop();
  }

  session.finishTimer = setTimeout(() => {
    if (host.getCurrentHold()?.session === session) {
      abandonRecognitionSession(session, host);
    }
  }, session.speech.finishTimeoutMs ?? VOICE_FINISH_TIMEOUT_MS);
}

function lockRecognitionHold(hold: Hold): boolean {
  if (hold.locked || hold.releasedAt !== null) {
    return false;
  }

  hold.locked = true;
  mediumImpactHaptic();
  return true;
}

function cancelRecognitionHold(hold: Hold): void {
  closeRecognitionSession(hold)?.speech.abort();
  mediumImpactHaptic();
}

export type RecognitionHost = {
  locale: string;
  autoSendMs: number;
  level: VoiceLevelMeter;
  onStart: () => void;
  onPhaseChange: (phase: 'listening' | 'finishing') => void;
  onLiveText: (text: string) => void;
  onEnd: (result: VoiceOutcome) => void;
};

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

      const hold: Hold = {
        pressedAt: Date.now(),
        releasedAt: null,
        locked: false,
        askingPermission: false,
        session: null,
      };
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
      if (!current || !lockRecognitionHold(current)) {
        return false;
      }

      if (sessionHost) {
        restartSilenceTimer(current, sessionHost);
      }

      return true;
    },
    cancel(): boolean {
      // Android reports the app as backgrounded under its permission dialog, which cancels a locked
      // hold. A hold that had to ask never records, so it stays to report the answer.
      if (!current || current.askingPermission) {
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

// expo-speech-recognition rejects with `error_<SpeechRecognizer code>` when Android's recognizer refuses.
function isRecognizerRefusal(error: unknown): boolean {
  return /^error_\d+$/.test((error as { code?: string } | null)?.code ?? '');
}

export async function triggerLanguageDownload(
  locale: string,
  errorMessage: string
): Promise<OfflineModelDownloadStatus | null> {
  try {
    const { status } = await loadSpeechModule().androidTriggerOfflineModelDownload({ locale });
    return status;
  } catch (error) {
    handleError(error, 'voiceInput.downloadLanguage', {
      snackbarMessage: errorMessage,
      sendToSentry: !isRecognizerRefusal(error),
    });
    return null;
  }
}

export async function acceptBrowserSpeechRecognition(): Promise<boolean> {
  try {
    await acceptBrowserVoice();
    return true;
  } catch (error) {
    handleError(error, 'voiceInput.acceptBrowserNotice');
    return false;
  }
}
