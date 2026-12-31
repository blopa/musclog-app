import type { LabelCapture } from '@/components/camera/useLiveLabelReader';
import type { PhotoChoice } from '@/components/camera/usePhotoRouting';
import type { MissingProduct } from '@/hooks/useBarcodeLookup';
import type { AiLabelProduct } from '@/utils/aiLabelProduct';

export type CameraOverlay =
  | { kind: 'context' }
  | { kind: 'modeMenu' }
  | { kind: 'barcodeTextSearch' }
  | { kind: 'newCustomFood'; name?: string; barcode?: string; labelCapture?: LabelCapture }
  | { kind: 'foodSearch'; initialTab: 'all' | 'myFoods' | 'openfood' | 'usda' | 'meals' }
  | { kind: 'aiLabelDetails'; product: AiLabelProduct };

export type CameraModal<Review> =
  | { kind: 'opticalReceiver' }
  | { kind: 'photoChoice'; choice: PhotoChoice }
  | Exclude<CameraOverlay, { kind: 'aiLabelDetails' }>
  | { kind: 'foodDetails' }
  | { kind: 'missingProduct'; product: MissingProduct }
  | { kind: 'mealPhotos' }
  | { kind: 'mealReview'; review: Review };

type CameraModalState<Review> = {
  isReceivingOptical: boolean;
  choice: PhotoChoice | null;
  overlay: CameraOverlay | null;
  detectedBarcode: string | null;
  missingProduct: MissingProduct | null;
  isMealSheetVisible: boolean;
  review: Review | null;
};

export function resolveCameraModal<Review>({
  isReceivingOptical,
  choice,
  overlay,
  detectedBarcode,
  missingProduct,
  isMealSheetVisible,
  review,
}: CameraModalState<Review>): CameraModal<Review> | null {
  if (isReceivingOptical) {
    return { kind: 'opticalReceiver' };
  }

  if (choice) {
    return { kind: 'photoChoice', choice };
  }

  if (overlay) {
    return overlay.kind === 'aiLabelDetails' ? { kind: 'foodDetails' } : overlay;
  }

  if (detectedBarcode !== null) {
    return { kind: 'foodDetails' };
  }

  if (missingProduct) {
    return { kind: 'missingProduct', product: missingProduct };
  }

  if (isMealSheetVisible) {
    return { kind: 'mealPhotos' };
  }

  return review ? { kind: 'mealReview', review } : null;
}
