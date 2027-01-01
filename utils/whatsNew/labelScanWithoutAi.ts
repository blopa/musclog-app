import { type TrackingFocus, tracksNutrition } from '@/constants/trackingFocus';
import { isLiveLabelSupported } from '@/utils/liveLabelSupport';

export const offersLabelScanWithoutAi = ({
  hasCamera,
  trackingFocus,
  hasAi,
  canReadText,
}: {
  hasCamera: boolean;
  trackingFocus: TrackingFocus;
  hasAi: boolean;
  canReadText: boolean;
}): boolean =>
  isLiveLabelSupported && canReadText && hasCamera && tracksNutrition(trackingFocus) && !hasAi;
