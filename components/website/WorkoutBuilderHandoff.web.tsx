import { useCallback, useEffect, useRef, useState } from 'react';

import { OpticalQrCanvas } from '@/components/optical/OpticalQrCanvas.web';
import { INPUT_BORDER } from '@/components/website/websiteColors';
import { useQrFrameLoop } from '@/hooks/useQrFrameLoop';
import { planFrameCache } from '@/utils/optical/bench';
import { packOpticalContainer } from '@/utils/optical/container';
import { getOpticalPreset } from '@/utils/optical/presets';
import type { QrRaster } from '@/utils/optical/qrRaster';
import { newOpticalSessionId, OpticalStream } from '@/utils/optical/senderSession';
import type { WorkoutBuilderDraft } from '@/utils/workoutBuilder/contract';
import { buildWorkoutBuilderOpticalPayload } from '@/utils/workoutBuilder/optical';

type Transfer = {
  draft: WorkoutBuilderDraft;
  raster: QrRaster | null;
  playing: boolean;
};

const buttonBase =
  'site-key min-h-11 rounded-control px-4 py-2 font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-bright disabled:opacity-50';
const buttonClass = `${buttonBase} site-solid border border-border-light bg-bg-card text-text-primary`;
const primaryClass = `${buttonBase} site-tone-primary bg-accent-bright text-text-on-accent`;

export default function WorkoutBuilderHandoff({ draft }: { draft: WorkoutBuilderDraft }) {
  const [transfer, setTransfer] = useState<Transfer | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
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
    setError(null);
    try {
      await action();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not prepare this workout.');
    } finally {
      setPending(false);
    }
  };

  const start = () =>
    run(async () => {
      const payload = buildWorkoutBuilderOpticalPayload(draft);
      const { container } = await packOpticalContainer(payload.json, {
        exportVersion: payload.exportVersion,
        payloadKind: payload.payloadKind,
      });
      const preset = getOpticalPreset('tiny');
      const stream = new OpticalStream(container, preset, newOpticalSessionId());
      loop.clear();
      loop.setFps(preset.defaultFps);
      loop.install(stream, planFrameCache(stream.k, preset.moduleCount).frames);
      setTransfer({ draft, playing: true, raster: null });
    });

  const download = () =>
    run(() => {
      const payload = buildWorkoutBuilderOpticalPayload(draft);
      const slug =
        draft.name
          .trim()
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-|-$/g, '') || 'workout';
      const url = URL.createObjectURL(new Blob([payload.json], { type: 'application/json' }));
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `${slug}.musclog.json`;
      document.body.append(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    });

  const workoutCount = draft.workouts.length;
  const exerciseCount = draft.workouts.reduce((sum, workout) => sum + workout.exercises.length, 0);

  let status: string | null = null;
  if (pending) {
    status = 'Preparing your workout…';
  } else if (liveTransfer) {
    status = running
      ? 'Showing QR. Keep both screens open until the preview appears.'
      : 'QR paused.';
  } else if (transfer) {
    status = 'Your draft changed. Show a new QR to send the latest version.';
  } else if (exerciseCount === 0) {
    status = 'Add an exercise before sharing.';
  }

  return (
    <section
      aria-labelledby="workout-builder-handoff"
      className="site-card space-y-4 rounded-card border bg-bg-card p-4 sm:p-6"
      style={{ borderColor: INPUT_BORDER }}
    >
      <div>
        <h2 className="text-xl font-bold text-text-primary" id="workout-builder-handoff">
          Send to phone
        </h2>
        <p className="mt-1 text-sm text-text-secondary">
          {workoutCount} {workoutCount === 1 ? 'workout' : 'workouts'} · {exerciseCount}{' '}
          {exerciseCount === 1 ? 'exercise' : 'exercises'}
        </p>
      </div>
      <ol className="list-decimal space-y-1 pl-5 text-sm text-text-secondary">
        <li>On your phone, open Musclog’s barcode camera.</li>
        <li>
          Point it at the moving code and tap <strong>Open optical reader</strong> when prompted.
        </li>
        <li>Review the workout or plan, then save it.</li>
      </ol>
      <p className="text-sm text-text-secondary">
        Use two screens for QR transfer. Your plan isn’t uploaded.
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
            {running ? 'Pause QR' : 'Resume QR'}
          </button>
        ) : (
          <button
            className={primaryClass}
            disabled={pending || exerciseCount === 0}
            onClick={() => void start()}
            type="button"
          >
            Show QR code
          </button>
        )}
        <button
          className={buttonClass}
          disabled={pending || exerciseCount === 0}
          onClick={() => void download()}
          type="button"
        >
          Download workout file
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
            Hide QR
          </button>
        ) : null}
      </div>
      <p className="text-sm text-text-secondary">
        On one device? Download the file. In Musclog, go to{' '}
        <strong>Workouts → Create workout → Build with ChatGPT or Claude</strong>, then choose{' '}
        <strong>Import a plan file</strong>. You don’t need an AI account to import.
      </p>
      <div aria-live="polite" className="text-sm text-text-secondary" role="status">
        {status}
      </div>
      {error ? (
        <p className="text-sm text-status-error" role="alert">
          {error}
        </p>
      ) : null}
      <div ref={containerRef}>
        {liveTransfer ? (
          <div
            aria-label="Animated Musclog workout transfer code"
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
