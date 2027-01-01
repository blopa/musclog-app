import { type TrackingFocus, tracksNutrition } from '@/constants/trackingFocus';
import { isLiveLabelSupported } from '@/utils/liveLabelSupport';

export const offersLabelScanWithoutAi = ({
  hasCamera,
  trackingFocus,
  hasAi,
}: {
  hasCamera: boolean;
  trackingFocus: TrackingFocus;
  hasAi: boolean;
}): boolean => isLiveLabelSupported && hasCamera && tracksNutrition(trackingFocus) && !hasAi;
