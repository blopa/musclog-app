export type CameraDeviceShape = {
  position: string;
  formats?: readonly { photoWidth: number; photoHeight: number }[];
};

/**
 * A camera that offers no format cannot be started: vision-camera's `useCameraFormat` throws
 * `device/invalid-device` for it during render. Some ROMs list such cameras anyway (a Poco X3 on
 * LineageOS lists its 2 MP macro sensor with no formats, because it has no video profiles).
 * A device with no `formats` list at all is an unknown shape and counts as usable.
 */
export function isUsableCameraDevice(device: { formats?: readonly unknown[] }): boolean {
  return !Array.isArray(device.formats) || device.formats.length > 0;
}

export const MIN_PHOTO_PIXEL_SHARE = 0.25;

function largestPhotoPixels(device: CameraDeviceShape): number {
  return (device.formats ?? []).reduce(
    (largest, format) => Math.max(largest, format.photoWidth * format.photoHeight),
    0
  );
}

/**
 * The cameras facing `position` that are worth opening, highest resolution first. Hand the result
 * to vision-camera's `getCameraDevice`, which scores lens types and keeps the FIRST device on a
 * tie. Its scoring alone picked the 2 MP macro camera on the Poco X3: that ROM reports the main
 * sensor's size wrong, so the 64 MP main camera read as "ultra-wide" and the macro as "wide".
 * Dropping unusable and auxiliary cameras, and putting the largest sensor first, makes every tie
 * land on the main camera.
 */
export function usableCameraDevices<T extends CameraDeviceShape>(
  devices: readonly T[],
  position: string
): T[] {
  const facing = devices.filter(
    (device) => device.position === position && isUsableCameraDevice(device)
  );
  const best = facing.reduce((largest, device) => Math.max(largest, largestPhotoPixels(device)), 0);

  return facing
    .filter((device) => largestPhotoPixels(device) >= best * MIN_PHOTO_PIXEL_SHARE)
    .map((device, index) => ({ device, index, pixels: largestPhotoPixels(device) }))
    .sort((a, b) => b.pixels - a.pixels || a.index - b.index)
    .map(({ device }) => device);
}

export function readHasCamera(
  readDevices: () => readonly { formats?: readonly unknown[] }[] | null | undefined
): boolean {
  try {
    const devices = readDevices();

    return Array.isArray(devices) ? devices.some(isUsableCameraDevice) : true;
  } catch {
    return true;
  }
}

const CAMERA_REFUSED_BY_DEVICE_CODES: ReadonlySet<string> = new Set([
  'device/camera-already-in-use',
  'system/camera-is-restricted',
]);

function hasCameraErrorCode(error: unknown, codes: ReadonlySet<string>): boolean {
  if (typeof error !== 'object' || error === null) {
    return false;
  }

  const { code, name } = error as { code?: unknown; name?: unknown };

  return [code, name].some((value) => typeof value === 'string' && codes.has(value));
}

export function isCameraRefusedByDevice(error: unknown): boolean {
  return hasCameraErrorCode(error, CAMERA_REFUSED_BY_DEVICE_CODES);
}

const CAMERA_RECOVERING_CODES: ReadonlySet<string> = new Set(['session/recoverable-error']);

export function isCameraRecovering(error: unknown): boolean {
  return hasCameraErrorCode(error, CAMERA_RECOVERING_CODES);
}
