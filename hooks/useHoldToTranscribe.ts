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

export type HoldToTranscribeOutcome = Exclude<VoiceOutcome, { kind: 'tooShort' }>;

export type HoldToTranscribe = {
  phase: HoldToTranscribePhase;
  locked: boolean;
  liveText: string;
  level: VoiceLevelMeter;
  outcome: HoldToTranscribeOutcome | null;
  onPressIn: () => void;
  onPressOut: () => void;
  lock: () => void;
  cancel: () => void;
  dismissOutcome: () => void;
  downloadLanguage: () => Promise<void>;
  allowBrowserRecognition: () => Promise<void>;
};

export type HoldToTranscribeOptions = {
  onText?: (text: string) => boolean;
  /** The button is the camera, so how to record is a swipe up from it. */
  viaCamera?: boolean;
  /** Quiet after the last new word before a locked hold sends itself; 0 or absent never does. */
  autoSendSeconds?: number;
};

export function useHoldToTranscribe(options?: HoldToTranscribeOptions): HoldToTranscribe {
  const { t, i18n } = useTranslation();
  const { showSnackbar } = useSnackbar();
  const locale = i18n.resolvedLanguage ?? i18n.language;
  const viaCamera = options?.viaCamera ?? false;
  const autoSendMs = (options?.autoSendSeconds ?? 0) * 1000;
  const holdHintKey = viaCamera ? 'voiceInput.holdHintCamera' : 'voiceInput.holdHint';
  const downloadDoneKey = viaCamera ? 'voiceInput.downloadDoneCamera' : 'voiceInput.downloadDone';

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
        showSnackbar('success', t(holdHintKey));
        return;
      }

      const takenByCaller = result.kind === 'text' && onTextRef.current?.(result.text) === true;
      if (!takenByCaller) {
        setOutcome(result);
      }
    },
    [holdHintKey, showSnackbar, t]
  );

  const sessionHost = useMemo<RecognitionHost>(
    () => ({
      locale,
      autoSendMs,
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
    [autoSendMs, endHold, level, locale]
  );

  const onPressIn = useCallback(() => controller.press(sessionHost), [controller, sessionHost]);
  const onPressOut = useCallback(() => controller.release(), [controller]);
  const lock = useCallback(() => {
    if (controller.lock()) {
      setLocked(true);
    }
  }, [controller]);
  const cancel = useCallback(() => {
    if (!controller.cancel()) {
      return;
    }

    setPhase('idle');
    setLiveText('');
    setLocked(false);
  }, [controller]);

  useEffect(() => () => controller.dispose(), [controller]);

  const dismissOutcome = useCallback(() => setOutcome(null), []);

  const downloadLanguage = useCallback(async () => {
    setOutcome(null);
    const status = await triggerLanguageDownload(locale, t('voiceInput.downloadFailed'));
    if (status === 'download_success') {
      showSnackbar('success', t(downloadDoneKey));
    } else if (status === 'download_scheduled') {
      showSnackbar('success', t('voiceInput.downloadScheduled'));
    }
    // 'opened_dialog' (Android 13): the system's own dialog tells the person what happens.
  }, [downloadDoneKey, locale, showSnackbar, t]);

  const allowBrowserRecognition = useCallback(async () => {
    setOutcome(null);
    if (await acceptBrowserSpeechRecognition()) {
      showSnackbar('success', t(holdHintKey));
    }
  }, [holdHintKey, showSnackbar, t]);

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
