import { readDeviceHasCamera } from '@/components/CameraView';
import { type TrackingFocus, tracksNutrition } from '@/constants/trackingFocus';
import { AiService } from '@/services/AiService';
import { isTextReaderDownloadable, textReader } from '@/services/textReader';
import { handleError } from '@/utils/handleError';
import { LABEL_READER_ROUTE } from '@/utils/onboardingRoutes';

async function needsTextReader(focus: TrackingFocus): Promise<boolean> {
  if (!isTextReaderDownloadable || !tracksNutrition(focus) || !readDeviceHasCamera()) {
    return false;
  }

  await textReader.refresh();
  if (textReader.getSnapshot()) {
    return false;
  }

  const config = await AiService.getAiConfig();

  return !config || (config.provider === 'on-device' && !config.vision);
}

export async function withTextReaderOffer(route: string, focus: TrackingFocus): Promise<string> {
  try {
    return (await needsTextReader(focus))
      ? `${LABEL_READER_ROUTE}?nextRoute=${encodeURIComponent(route)}`
      : route;
  } catch (error) {
    handleError(error, 'textReaderOffer', { showSnackbar: false });

    return route;
  }
}
