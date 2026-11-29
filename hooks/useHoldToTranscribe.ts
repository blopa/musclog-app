import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { useSnackbar } from '@/context/SnackbarContext';
import {
  acceptBrowserSpeechRecognition,
  createRecognitionController,
  type RecognitionHost,
  triggerLanguageDownload,
} from '@/services/voiceRecognition';
import { type VoiceOutcome } from '@/utils/voiceInput';
import { createVoiceLevelMeter, type VoiceLevelMeter } from '@/utils/voiceLevel';

export type HoldToTranscribePhase = 'idle' | 'preparing' | 'listening' | 'finishing';

/** What the person is shown once a hold ends; a tap's "hold it" hint is a snackbar instead. */
export type HoldToTranscribeOutcome = Exclude<VoiceOutcome, { kind: 'tooShort' }>;

export type HoldToTranscribe = {
  /** `preparing` covers permission and availability checks, `finishing` the wait for the last result. */
  phase: HoldToTranscribePhase;
  /** The hold goes on without a finger on the button, until a press on it or `cancel`. */
  locked: boolean;
  /** What this hold has heard so far, for a live caption; empty outside a hold. */
  liveText: string;
  /**
   * The microphone level of the running hold, for a waveform: measured on a phone, one burst per
   * recognized result on the web (`utils/voiceLevel.ts`). Stable for the hook's lifetime and reset
   * at every session start; reading it never re-renders.
   */
  level: VoiceLevelMeter;
  /** The last hold's text or failure, until `dismissOutcome`. */
  outcome: HoldToTranscribeOutcome | null;
  /** Starts a hold; on a locked one, finishes it. */
  onPressIn: () => void;
  /** Finishes the hold, unless it is locked. */
  onPressOut: () => void;
  /** Keeps the running hold going after the finger leaves. */
  lock: () => void;
  /** Throws the running hold away: no text, no outcome. */
  cancel: () => void;
  dismissOutcome: () => void;
  /** Android only: asks the system to download the speech model for the app's language. */
  downloadLanguage: () => Promise<void>;
  /** Web only: accepts the notice about the browser doing the speech recognition. */
  allowBrowserRecognition: () => Promise<void>;
};

export type HoldToTranscribeOptions = {
  /**
   * Takes a successful transcript instead of the transcript modal. Returning `true` means the
   * caller handled it (`outcome` stays null); `false` falls back to showing it. Failures and
   * too-short taps never reach it. Read through a ref, so a new function identity is harmless.
   */
  onText?: (text: string) => boolean;
};

/**
 * Hold-to-talk speech to text in the app's language: recognized on the device on a phone, by the
 * browser on the web.
 *
 * One hold is one recognition session: press-in checks permission and availability, then starts
 * continuous recognition; letting go stops it and the final text (or why there is none) becomes
 * `outcome`, unless `options.onText` takes the text. A hold can also be locked, which keeps it
 * listening (restarting a recognizer that ends by itself) until the next press, or cancelled.
 * Listeners exist only while this instance's session runs, so the copies of the bottom bar that
 * hidden tabs keep mounted never react to another bar's session. The pure rules are
 * `utils/voiceInput.ts`, and the imperative recognizer session lives in `services/voiceRecognition.ts`.
 */
export function useHoldToTranscribe(options?: HoldToTranscribeOptions): HoldToTranscribe {
  const { t, i18n } = useTranslation();
  const { showSnackbar } = useSnackbar();
  const locale = i18n.resolvedLanguage ?? i18n.language;

  const [phase, setPhase] = useState<HoldToTranscribePhase>('idle');
  const [liveText, setLiveText] = useState('');
  const [locked, setLocked] = useState(false);
  const [outcome, setOutcome] = useState<HoldToTranscribeOutcome | null>(null);
  const [controller] = useState(createRecognitionController);
  const onTextRef = useRef<HoldToTranscribeOptions['onText']>(options?.onText);
  const [level] = useState(createVoiceLevelMeter);

  useEffect(() => {
    onTextRef.current = options?.onText;
  }, [options?.onText]);

  const endHold = useCallback(
    (result: VoiceOutcome) => {
      setPhase('idle');
      setLiveText('');
      setLocked(false);
      if (result.kind === 'tooShort') {
        showSnackbar('success', t('voiceInput.holdHint'));
        return;
      }

      const takenByCaller = result.kind === 'text' && onTextRef.current?.(result.text) === true;
      if (!takenByCaller) {
        setOutcome(result);
      }
    },
    [showSnackbar, t]
  );

  const sessionHost = useMemo<RecognitionHost>(
    () => ({
      locale,
      level,
      onStart: () => {
        setOutcome(null);
        setLocked(false);
        setPhase('preparing');
      },
      onPhaseChange: setPhase,
      onLiveText: setLiveText,
      onEnd: endHold,
    }),
    [endHold, level, locale]
  );

  const onPressIn = useCallback(() => controller.press(sessionHost), [controller, sessionHost]);
  const onPressOut = useCallback(() => controller.release(), [controller]);
  const lock = useCallback(() => {
    if (controller.lock()) {
      setLocked(true);
    }
  }, [controller]);
  const cancel = useCallback(() => {
    if (controller.cancel()) {
      setPhase('idle');
      setLiveText('');
      setLocked(false);
    }
  }, [controller]);

  useEffect(() => () => controller.dispose(), [controller]);

  const dismissOutcome = useCallback(() => setOutcome(null), []);

  const downloadLanguage = useCallback(async () => {
    setOutcome(null);
    const status = await triggerLanguageDownload(locale, t('voiceInput.downloadFailed'));
    if (status === 'download_success') {
      showSnackbar('success', t('voiceInput.downloadDone'));
    } else if (status === 'download_scheduled') {
      showSnackbar('success', t('voiceInput.downloadScheduled'));
    }
    // 'opened_dialog' (Android 13): the system's own dialog tells the person what happens.
  }, [locale, showSnackbar, t]);

  const allowBrowserRecognition = useCallback(async () => {
    setOutcome(null);
    if (await acceptBrowserSpeechRecognition()) {
      showSnackbar('success', t('voiceInput.holdHint'));
    }
  }, [showSnackbar, t]);

  return {
    phase,
    locked,
    liveText,
    level,
    outcome,
    onPressIn,
    onPressOut,
    lock,
    cancel,
    dismissOutcome,
    downloadLanguage,
    allowBrowserRecognition,
  };
}
