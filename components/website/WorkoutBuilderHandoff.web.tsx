import { useCallback, useEffect, useRef, useState } from 'react';
import { Trans, useTranslation } from 'react-i18next';

import { OpticalQrCanvas } from '@/components/optical/OpticalQrCanvas.web';
import { countExercises, downloadName } from '@/components/website/tools/workoutBuilderModel';
import { INPUT_BORDER } from '@/components/website/websiteColors';
import { useQrFrameLoop } from '@/hooks/useQrFrameLoop';
import { downloadBlob, downloadTextFile } from '@/utils/browserDownload';
import { packOpticalContainer } from '@/utils/optical/container';
import { openOpticalStream } from '@/utils/optical/openStream';
import { buildOpticalGif } from '@/utils/optical/qrGif';
import type { QrRaster } from '@/utils/optical/qrRaster';
import { shareSenderPayload } from '@/utils/share/shareSenderPayload';
import {
  type WorkoutBuilderDraft,
  WorkoutBuilderError,
  type WorkoutBuilderIssue,
} from '@/utils/workoutBuilder/contract';
import { buildWorkoutBuilderEnvelope } from '@/utils/workoutBuilder/envelope';

type Transfer = {
  draft: WorkoutBuilderDraft;
  raster: QrRaster | null;
  playing: boolean;
};

type Failure = WorkoutBuilderIssue | 'failed';

const ISSUE_KEYS: Record<WorkoutBuilderIssue['code'], string> = {
  outOfRange: 'websiteToolWorkoutBuilder.issues.outOfRange',
  workoutName: 'websiteToolWorkoutBuilder.issues.workoutName',
  planName: 'websiteToolWorkoutBuilder.issues.planName',
  eachWorkoutName: 'websiteToolWorkoutBuilder.issues.eachWorkoutName',
  addExercise: 'websiteToolWorkoutBuilder.issues.addExercise',
  addExerciseTo: 'websiteToolWorkoutBuilder.issues.addExerciseTo',
  chooseDay: 'websiteToolWorkoutBuilder.issues.chooseDay',
  incompleteExercise: 'websiteToolWorkoutBuilder.issues.incompleteExercise',
  unknownExercise: 'websiteToolWorkoutBuilder.issues.unknownExercise',
};

const buttonBase =
  'site-key min-h-11 rounded-control px-4 py-2 font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-bright disabled:opacity-50';
const buttonClass = `${buttonBase} site-solid border border-border-light bg-bg-card text-text-primary`;
const primaryClass = `${buttonBase} site-tone-primary bg-accent-bright text-text-on-accent`;

const QR_PRESET = 'tiny';

function sharePayload(draft: WorkoutBuilderDraft) {
  return shareSenderPayload({ envelope: buildWorkoutBuilderEnvelope(draft), photo: 'none' });
}

async function packDraft(draft: WorkoutBuilderDraft) {
  const payload = sharePayload(draft);
  const { container } = await packOpticalContainer(payload.json, {
    exportVersion: payload.exportVersion,
    payloadKind: payload.payloadKind,
  });

  return container;
}

export default function WorkoutBuilderHandoff({ draft }: { draft: WorkoutBuilderDraft }) {
  const { t } = useTranslation();
  const [transfer, setTransfer] = useState<Transfer | null>(null);
  const [pending, setPending] = useState(false);
  const [failure, setFailure] = useState<Failure | null>(null);
  const [canvasBudget, setCanvasBudget] = useState(280);
  const containerRef = useRef<HTMLDivElement>(null);
  const liveTransfer = transfer?.draft === draft ? transfer : null;
  const running = Boolean(liveTransfer?.playing);
  const onFrame = useCallback((raster: QrRaster) => {
    setTransfer((current) => (current ? { ...current, raster } : current));
  }, []);
  const loop = useQrFrameLoop({ onFrame, running });

  useEffect(() => {
    const element = containerRef.current;
    if (!element || typeof ResizeObserver === 'undefined') {
      return;
    }

    const observer = new ResizeObserver(([entry]) => {
      if (entry) {
        // The shared canvas adds a white 12 px surround on each side.
        setCanvasBudget(Math.max(80, Math.min(544, Math.floor(entry.contentRect.width - 24))));
      }
    });
    observer.observe(element);

    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const pauseOnHide = () => {
      if (document.hidden) {
        setTransfer((current) => (current ? { ...current, playing: false } : current));
      }
    };

    document.addEventListener('visibilitychange', pauseOnHide);

    return () => document.removeEventListener('visibilitychange', pauseOnHide);
  }, []);

  const run = async (action: () => void | Promise<void>) => {
    setPending(true);
    setFailure(null);
    try {
      await action();
    } catch (reason) {
      setFailure(reason instanceof WorkoutBuilderError ? reason.issue : 'failed');
    } finally {
      setPending(false);
    }
  };

  const start = () =>
    run(async () => {
      const { plan, preset, stream } = openOpticalStream(await packDraft(draft), QR_PRESET);
      loop.clear();
      loop.setFps(preset.defaultFps);
      loop.install(stream, plan.frames);
      setTransfer({ draft, playing: true, raster: null });
    });

  const download = () =>
    run(() =>
      downloadTextFile(downloadName(draft.name), sharePayload(draft).json, 'application/json')
    );

  const downloadGif = () =>
    run(async () => {
      const gif = await buildOpticalGif(await packDraft(draft), QR_PRESET);
      downloadBlob(downloadName(draft.name, 'gif'), new Blob([gif], { type: 'image/gif' }));
    });

  const exerciseCount = countExercises(draft);
  let failureText: string | null = null;
  if (failure === 'failed') {
    failureText = t('websiteToolWorkoutBuilder.handoff.failed');
  } else if (failure) {
    failureText = t(ISSUE_KEYS[failure.code], { ...failure });
  }

  let status: string | null = null;
  if (pending) {
    status = t('websiteToolWorkoutBuilder.handoff.preparing');
  } else if (liveTransfer) {
    status = running
      ? t('websiteToolWorkoutBuilder.handoff.showing')
      : t('websiteToolWorkoutBuilder.handoff.paused');
  } else if (transfer) {
    status = t('websiteToolWorkoutBuilder.handoff.changed');
  } else if (exerciseCount === 0) {
    status = t('websiteToolWorkoutBuilder.handoff.addExercise');
  }

  return (
    <section
      aria-labelledby="workout-builder-handoff"
      className="site-card space-y-4 rounded-card border bg-bg-card p-4 sm:p-6"
      style={{ borderColor: INPUT_BORDER }}
    >
      <div>
        <h2 className="text-xl font-bold text-text-primary" id="workout-builder-handoff">
          {t('websiteToolWorkoutBuilder.sendToPhone')}
        </h2>
        <p className="mt-1 text-sm text-text-secondary">
          {t('websiteToolWorkoutBuilder.handoff.workouts', { count: draft.workouts.length })} ·{' '}
          {t('websiteToolWorkoutBuilder.handoff.exercises', { count: exerciseCount })}
        </p>
      </div>
      <ol className="list-decimal space-y-1 pl-5 text-sm text-text-secondary">
        <li>{t('websiteToolWorkoutBuilder.handoff.stepOpen')}</li>
        <li>
          <Trans
            i18nKey="websiteToolWorkoutBuilder.handoff.stepPoint"
            components={{ strong: <strong /> }}
          />
        </li>
        <li>{t('websiteToolWorkoutBuilder.handoff.stepReview')}</li>
      </ol>
      <p className="text-sm text-text-secondary">
        {t('websiteToolWorkoutBuilder.handoff.private')}
      </p>
      <div className="flex flex-wrap gap-2">
        {liveTransfer ? (
          <button
            className={primaryClass}
            onClick={() =>
              setTransfer((current) =>
                current ? { ...current, playing: !current.playing } : current
              )
            }
            type="button"
          >
            {running
              ? t('websiteToolWorkoutBuilder.handoff.pause')
              : t('websiteToolWorkoutBuilder.handoff.resume')}
          </button>
        ) : (
          <button
            className={primaryClass}
            disabled={pending || exerciseCount === 0}
            onClick={() => void start()}
            type="button"
          >
            {t('websiteToolWorkoutBuilder.handoff.show')}
          </button>
        )}
        <button
          className={buttonClass}
          disabled={pending || exerciseCount === 0}
          onClick={() => void download()}
          type="button"
        >
          {t('websiteToolWorkoutBuilder.handoff.download')}
        </button>
        <button
          className={buttonClass}
          disabled={pending || exerciseCount === 0}
          onClick={() => void downloadGif()}
          type="button"
        >
          {t('websiteToolWorkoutBuilder.handoff.downloadGif')}
        </button>
        {liveTransfer ? (
          <button
            className={buttonClass}
            onClick={() => {
              loop.clear();
              setTransfer(null);
            }}
            type="button"
          >
            {t('websiteToolWorkoutBuilder.handoff.hide')}
          </button>
        ) : null}
      </div>
      <p className="text-sm text-text-secondary">
        <Trans
          i18nKey="websiteToolWorkoutBuilder.handoff.oneDevice"
          components={{ strong: <strong /> }}
        />
      </p>
      <p className="text-sm text-text-secondary">
        {t('websiteToolWorkoutBuilder.handoff.gifHint')}
      </p>
      <div aria-live="polite" className="text-sm text-text-secondary" role="status">
        {status}
      </div>
      {failureText ? (
        <p className="text-sm text-status-error" role="alert">
          {failureText}
        </p>
      ) : null}
      <div ref={containerRef}>
        {liveTransfer ? (
          <div
            aria-label={t('websiteToolWorkoutBuilder.handoff.codeLabel')}
            className="flex justify-center"
            role="img"
          >
            <OpticalQrCanvas budgetDp={canvasBudget} raster={liveTransfer.raster} />
          </div>
        ) : null}
      </div>
    </section>
  );
}
