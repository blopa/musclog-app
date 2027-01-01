import { deleteAsync } from 'expo-file-system/legacy';
import { type RefObject, useEffect, useEffectEvent, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AppState } from 'react-native';

import type { CameraFrame, CameraViewRef } from '@/components/CameraView';
import { useSettings } from '@/hooks/useSettings';
import { recognizeLabelText } from '@/services/labelOcr';
import { handleError } from '@/utils/handleError';
import { inBackground } from '@/utils/inBackground';
import { combineLabelFrames, hasLabelMacro, labelStatus, readLabelFrame } from '@/utils/liveLabel';
import {
  addLiveLabelFrame,
  captureLiveLabel,
  type LabelCapture,
  liveLabelPhotoUris,
  type LiveLabelSession,
  NEW_LIVE_LABEL_SESSION,
  resetLiveLabel,
} from '@/utils/liveLabelSession';
import { TextReaderDownloadingError } from '@/utils/ocrErrors';

const READ_GAP_MS = 400;
const BACKGROUND_READ_GAP_MS = 900;
const FAILURES_BEFORE_REPORT = 5;

function discard(uri: string): void {
  if (uri.startsWith('file:')) {
    inBackground(deleteAsync(uri, { idempotent: true }), 'useLiveLabelReader.discard');
  }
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
  const [session, setSession] = useState(NEW_LIVE_LABEL_SESSION);
  const [isPreparing, setIsPreparing] = useState(false);
  const sessionRef = useRef(NEW_LIVE_LABEL_SESSION);
  const failuresRef = useRef(0);
  const reading = useMemo(() => combineLabelFrames(session.frames), [session.frames]);

  const commit = (next: LiveLabelSession, unusedUris: string[]) => {
    sessionRef.current = next;
    setSession(next);
    unusedUris.forEach(discard);
  };

  const readFrame = useEffectEvent(async (isStopped: () => boolean) => {
    const camera = cameraRef.current;
    if (!camera || AppState.currentState !== 'active') {
      return;
    }

    let captured: CameraFrame | undefined;
    try {
      captured = await camera.captureFrameAsync();
      const read = readLabelFrame(
        await recognizeLabelText(captured.uri, language),
        labelEnergyUnit
      );
      if (isStopped()) {
        discard(captured.uri);

        return;
      }

      failuresRef.current = 0;
      setIsPreparing(false);
      const added = addLiveLabelFrame(sessionRef.current, read, captured, { onlyLabels });
      commit(added.session, added.unusedUris);
      if (added.locked) {
        onLocked(added.locked);
      }
    } catch (error) {
      if (captured) {
        discard(captured.uri);
      }

      if (error instanceof TextReaderDownloadingError) {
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

  useEffect(() => () => liveLabelPhotoUris(sessionRef.current).forEach(discard), []);

  const capture = (): LabelCapture => {
    const taken = captureLiveLabel(sessionRef.current);
    commit(taken.session, taken.unusedUris);

    return taken.capture;
  };

  const reset = () => {
    const cleared = resetLiveLabel(sessionRef.current);
    commit(cleared.session, cleared.unusedUris);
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
