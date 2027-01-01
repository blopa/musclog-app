import { type TrackingFocus, tracksNutrition } from '@/constants/trackingFocus';
import { isTextReaderDownloadable } from '@/services/textReader';

export const offersLabelReader = ({
  hasCamera,
  trackingFocus,
  hasReader,
}: {
  hasCamera: boolean;
  trackingFocus: TrackingFocus;
  hasReader: boolean;
}): boolean =>
  isTextReaderDownloadable && hasCamera && tracksNutrition(trackingFocus) && !hasReader;
