import * as Sentry from '@sentry/react-native';

const PREVIEW_READY_TIMEOUT_MS = 2000;

/**
 * Upper bound on the `takePhoto()` fallback. The underlying CameraX capture request cannot be
 * cancelled, but on devices where the still-capture pipeline stalls (a documented,
 * device-specific CameraX failure mode — captures that take tens of seconds or never invoke
 * their callback at all) this converts a silent multi-tens-of-seconds hang into a fast,
 * visible camera error the user can simply retry.
 */
const FALLBACK_PHOTO_TIMEOUT_MS = 10000;

const SLOW_SHUTTER_THRESHOLD_MS = 3000;

type ShutterOutcome = {
  path: 'snapshot' | 'takePhoto-fallback' | 'fallback-failed';
  previewWaitMs: number;
  totalMs: number;
  snapshotError?: string;
  fallbackError?: string;
};

const reportShutterOutcome = (outcome: ShutterOutcome) => {
  console.log(`[CameraView] shutter outcome: ${JSON.stringify(outcome)}`);
  if (outcome.path !== 'snapshot' || outcome.totalMs >= SLOW_SHUTTER_THRESHOLD_MS) {
    Sentry.captureMessage('camera-shutter-slow-or-fallback', {
      level: 'warning',
      extra: { ...outcome },
    });
  }
};

const withTimeout = <T>(promise: Promise<T>, ms: number, label: string): Promise<T> =>
  new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error(`${label} timed out after ${ms}ms`));
      const timedOutAt = Date.now();
      promise.then(
        () =>
          console.log(
            `[CameraView] ${label} settled ${Date.now() - timedOutAt}ms after timing out`
          ),
        () =>
          console.log(`[CameraView] ${label} failed ${Date.now() - timedOutAt}ms after timing out`)
      );
    }, ms);

    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error) => {
        clearTimeout(timer);
        reject(error);
      }
    );
  });

type SnapshotLadderPrimitives = {
  previewReady: Promise<void>;
  takeSnapshot: () => Promise<{ uri: string }>;
  takePhotoFallback: () => Promise<{ uri: string }>;
};

export async function captureWithSnapshotLadder({
  previewReady,
  takeSnapshot,
  takePhotoFallback,
}: SnapshotLadderPrimitives): Promise<{ uri: string }> {
  const startedAt = Date.now();

  // Snapshot reads whatever the preview has already rendered (Android: `PreviewView.getBitmap()`,
  // which is null until the first frame is painted); tapping the shutter within the first moment
  // or two of opening the camera can race that. Wait for the real readiness signal (bounded, so a
  // stalled preview can't hang the shutter forever) rather than letting the snapshot fail and
  // silently paying for a full takePhoto() fallback on effectively every "first shot". The timer
  // is cleared once the preview signals, so the common (fast) path leaves no timer behind.
  await new Promise<void>((resolve) => {
    const timer = setTimeout(resolve, PREVIEW_READY_TIMEOUT_MS);
    const settle = () => {
      clearTimeout(timer);
      resolve();
    };

    previewReady.then(settle, settle);
  });
  const previewWaitMs = Date.now() - startedAt;

  let snapshotError: string | undefined;
  try {
    const snapshot = await takeSnapshot();
    reportShutterOutcome({ path: 'snapshot', previewWaitMs, totalMs: Date.now() - startedAt });
    return snapshot;
  } catch (error) {
    snapshotError = error instanceof Error ? error.message : String(error);
  }

  try {
    const photo = await withTimeout(
      takePhotoFallback(),
      FALLBACK_PHOTO_TIMEOUT_MS,
      'fallback takePhoto'
    );
    reportShutterOutcome({
      path: 'takePhoto-fallback',
      previewWaitMs,
      totalMs: Date.now() - startedAt,
      snapshotError,
    });
    return photo;
  } catch (fallbackError) {
    reportShutterOutcome({
      path: 'fallback-failed',
      previewWaitMs,
      totalMs: Date.now() - startedAt,
      snapshotError,
      fallbackError: fallbackError instanceof Error ? fallbackError.message : String(fallbackError),
    });
    throw fallbackError;
  }
}
