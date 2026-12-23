export const BARCODE_PHOTO_QUALITY = 0.8;
export const AI_PHOTO_QUALITY = 0.85;
const noop = async () => {};

export function useCameraCaptureFlow() {
  return { takePicture: noop, pickFromGallery: noop };
}
