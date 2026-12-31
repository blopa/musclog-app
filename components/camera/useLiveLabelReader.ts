import { deleteAsync } from 'expo-file-system/legacy';
import { type RefObject, useEffect, useEffectEvent, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AppState, Platform } from 'react-native';

import type { LabelPhotoOptions } from '@/components/camera/useLabelScanSession';
import type { CameraFrame, CameraViewRef } from '@/components/CameraView';
import { useSettings } from '@/hooks/useSettings';
import { recognizeText } from '@/services/OcrService';
import { toFileUri } from '@/utils/fileUri';
import { handleError } from '@/utils/handleError';
import { inBackground } from '@/utils/inBackground';
import {
  combineLabelFrames,
  frameScore,
  hasLabelMacro,
  isTextReaderDownloading,
  keepRecentFrames,
  type LabelFrame,
  type LabelReading,
  labelReadingKey,
  labelStatus,
  readingOfStill,
  readLabelFrame,
} from '@/utils/liveLabel';
import { nutritionRules } from '@/utils/rules/nutrition';
import { showSnackbar } from '@/utils/snackbarService';

export const isLiveLabelSupported = Platform.OS !== 'web';

const READ_GAP_MS = 400;
const BACKGROUND_READ_GAP_MS = 900;
const FAILURES_BEFORE_REPORT = 5;
const NOTHING_SEEN: LabelFrame = { seen: {}, looksLikeLabel: false };
const EMPTY_SESSION = { frames: [] as LabelFrame[], framesRead: 0 };

export type LabelPhoto = CameraFrame & { isPreview: boolean };

export type LabelCapture = LabelReading & { photo?: LabelPhoto };

type Candidate = { photo: LabelPhoto; score: number; frameNumber: number };

function discard(uri: string | undefined): void {
  if (uri?.startsWith('file:')) {
    inBackground(deleteAsync(uri, { idempotent: true }), 'useLiveLabelReader.discard');
  }
}

export function useStillLabelReader(onRead: (capture: LabelCapture) => void) {
  const { t, i18n } = useTranslation();
  const { labelEnergyUnit } = useSettings();
  const language = i18n.resolvedLanguage ?? i18n.language;

  return async (uri: string, { ocr, onFailure }: LabelPhotoOptions = {}) => {
    const nothingRead = (messageKey = 'food.aiCamera.liveLabel.nothingRead') => {
      const message = t(messageKey);

      return onFailure ? onFailure(message) : showSnackbar('error', message);
    };

    try {
      const frame = readLabelFrame(ocr ?? (await recognizeText(uri, language)), labelEnergyUnit);
      const reading = readingOfStill(frame);
      if (hasLabelMacro(reading)) {
        onRead({ ...reading, photo: { uri: toFileUri(uri), isPreview: false } });
      } else {
        nothingRead();
      }
    } catch (error) {
      if (isTextReaderDownloading(error)) {
        nothingRead('food.aiCamera.liveLabel.preparing');

        return;
      }

      handleError(error, 'useStillLabelReader', { showSnackbar: false });
      nothingRead();
    }
  };
}

export function useLiveLabelReader({
  cameraRef,
  isReading,
  onlyLabels,
  onLocked,
}: {
  cameraRef: RefObject<CameraViewRef | null>;
  isReading: boolean;
  onlyLabels: boolean;
  onLocked: (capture: LabelCapture) => void;
}) {
  const { i18n } = useTranslation();
  const { labelEnergyUnit } = useSettings();
  const language = i18n.resolvedLanguage ?? i18n.language;
  const [session, setSession] = useState(EMPTY_SESSION);
  const [isPreparing, setIsPreparing] = useState(false);
  const sessionRef = useRef(EMPTY_SESSION);
  const bestRef = useRef<Candidate | null>(null);
  const takenRef = useRef<LabelPhoto | undefined>(undefined);
  const lockedKeyRef = useRef<string | null>(null);
  const handedOutRef = useRef(false);
  const failuresRef = useRef(0);
  const reading = useMemo(() => combineLabelFrames(session.frames), [session.frames]);

  const handOutPhoto = (): LabelPhoto | undefined => {
    handedOutRef.current = true;
    const best = bestRef.current?.photo;
    if (best) {
      discard(takenRef.current?.uri);
      takenRef.current = best;
      bestRef.current = null;
    }

    return takenRef.current;
  };

  const keepIfClearer = (captured: CameraFrame, frame: LabelFrame, frameNumber: number) => {
    const score = frameScore(frame);
    const best = bestRef.current;
    const isStale =
      !best || frameNumber - best.frameNumber >= nutritionRules.liveLabel.windowFrames;
    if (score > 0 && (isStale || score >= best.score)) {
      discard(best?.photo.uri);
      bestRef.current = { photo: { ...captured, isPreview: true }, score, frameNumber };
    } else {
      discard(captured.uri);
    }
  };

  const readFrame = useEffectEvent(async (isStopped: () => boolean) => {
    const camera = cameraRef.current;
    if (!camera || AppState.currentState !== 'active') {
      return;
    }

    let captured: CameraFrame | undefined;
    try {
      captured = await camera.captureFrameAsync();
      const read = readLabelFrame(await recognizeText(captured.uri, language), labelEnergyUnit);
      if (isStopped()) {
        discard(captured.uri);

        return;
      }

      const frame = onlyLabels && !read.looksLikeLabel ? NOTHING_SEEN : read;
      const earlier = handedOutRef.current ? EMPTY_SESSION : sessionRef.current;
      handedOutRef.current = false;
      const next = {
        frames: keepRecentFrames(earlier.frames, frame),
        framesRead: earlier.framesRead + 1,
      };
      sessionRef.current = next;
      failuresRef.current = 0;
      setIsPreparing(false);
      setSession(next);
      keepIfClearer(captured, frame, next.framesRead);

      const { checked, values } = combineLabelFrames(next.frames);
      if (checked && lockedKeyRef.current !== labelReadingKey(checked)) {
        lockedKeyRef.current = labelReadingKey(checked);
        onLocked({ checked, values, photo: handOutPhoto() });
      }
    } catch (error) {
      discard(captured?.uri);
      if (isTextReaderDownloading(error)) {
        setIsPreparing(true);

        return;
      }

      failuresRef.current += 1;
      if (failuresRef.current === FAILURES_BEFORE_REPORT) {
        handleError(error, 'useLiveLabelReader.readFrame', { showSnackbar: false });
      }
    }
  });

  useEffect(() => {
    if (!isReading) {
      return;
    }

    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    const gap = onlyLabels ? BACKGROUND_READ_GAP_MS : READ_GAP_MS;
    const tick = () => {
      inBackground(
        readFrame(() => stopped).then(() => {
          if (!stopped) {
            timer = setTimeout(tick, gap);
          }
        }),
        'useLiveLabelReader.tick'
      );
    };

    timer = setTimeout(tick, gap);

    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [isReading, onlyLabels]);

  useEffect(
    () => () => {
      discard(bestRef.current?.photo.uri);
      discard(takenRef.current?.uri);
    },
    []
  );

  const capture = (): LabelCapture => ({ ...reading, photo: handOutPhoto() });

  const reset = () => {
    sessionRef.current = EMPTY_SESSION;
    lockedKeyRef.current = null;
    discard(bestRef.current?.photo.uri);
    bestRef.current = null;
    setSession(EMPTY_SESSION);
  };

  return {
    reading,
    hasMacro: hasLabelMacro(reading),
    status: isPreparing
      ? ({ kind: 'preparing' } as const)
      : labelStatus(reading, session.framesRead),
    capture,
    reset,
  };
}
