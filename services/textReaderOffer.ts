import { readDeviceHasCamera } from '@/components/CameraView';
import { type TrackingFocus } from '@/constants/trackingFocus';
import { AiService } from '@/services/AiService';
import { isTextReaderDownloadable, textReader } from '@/services/textReader';
import { handleError } from '@/utils/handleError';
import { offersLabelReader } from '@/utils/offersLabelReader';
import { LABEL_READER_ROUTE } from '@/utils/onboardingRoutes';

async function needsTextReader(focus: TrackingFocus): Promise<boolean> {
  if (!isTextReaderDownloadable) {
    return false;
  }

  await textReader.refresh();

  return offersLabelReader({
    hasCamera: readDeviceHasCamera(),
    trackingFocus: focus,
    hasReader: textReader.hasDownloadedReader(),
  });
}

async function hasAiThatReadsPhotos(): Promise<boolean> {
  const config = await AiService.getAiConfig();

  return !!config && !(config.provider === 'on-device' && !config.vision);
}

export async function withTextReaderOffer(route: string, focus: TrackingFocus): Promise<string> {
  try {
    if (!(await needsTextReader(focus))) {
      return route;
    }

    const withAi = (await hasAiThatReadsPhotos()) ? '&aiReadsPhotos=true' : '';

    return `${LABEL_READER_ROUTE}?nextRoute=${encodeURIComponent(route)}${withAi}`;
  } catch (error) {
    handleError(error, 'textReaderOffer', { showSnackbar: false });

    return route;
  }
}
