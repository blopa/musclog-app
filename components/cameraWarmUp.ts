import * as Sentry from '@sentry/react-native';
import { File } from 'expo-file-system';

const WARM_UP_SLOW_THRESHOLD_MS = 5000;

// CameraX aborts a pending capture with this when its use case is unbound or detached.
// vision-camera passes it on as `unknown/unknown`, so only the message identifies it.
const CAMERAX_ABORT_MESSAGE = 'Camera is closed.';

export async function runCameraWarmUp(
  takePhoto: (options: { shutterSound: boolean }) => Promise<{ uri: string }>,
  isSessionAlive: () => boolean = () => true
): Promise<void> {
  const startedAt = Date.now();
  try {
    const photo = await takePhoto({ shutterSound: false });
    const durationMs = Date.now() - startedAt;
    console.log(`[CameraView] warm-up capture took ${durationMs}ms`);
    if (durationMs >= WARM_UP_SLOW_THRESHOLD_MS) {
      Sentry.captureMessage('camera-warm-up-slow', {
        level: 'warning',
        extra: { durationMs },
      });
    }

    try {
      const file = new File(photo.uri);
      if (file.exists) {
        file.delete();
      }
    } catch {}
  } catch (error) {
    const durationMs = Date.now() - startedAt;
    const message = error instanceof Error ? error.message : String(error);
    const abortedInTime =
      message === CAMERAX_ABORT_MESSAGE && durationMs < WARM_UP_SLOW_THRESHOLD_MS;

    if (!isSessionAlive() || abortedInTime) {
      console.log(`[CameraView] warm-up capture aborted (camera closed) after ${durationMs}ms`);
      return;
    }

    console.log(`[CameraView] warm-up capture failed after ${durationMs}ms`);
    Sentry.captureMessage('camera-warm-up-failed', {
      level: 'warning',
      extra: { durationMs, error: message },
    });
  }
}
