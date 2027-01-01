import { type TrackingFocus, tracksNutrition } from '@/constants/trackingFocus';
import { isTextReaderDownloadable } from '@/services/textReader';

export const offersLabelReader = ({
  hasCamera,
  trackingFocus,
  canReadText,
}: {
  hasCamera: boolean;
  trackingFocus: TrackingFocus;
  canReadText: boolean;
}): boolean =>
  isTextReaderDownloadable && hasCamera && tracksNutrition(trackingFocus) && !canReadText;
