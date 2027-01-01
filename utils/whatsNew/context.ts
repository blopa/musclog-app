import { readDeviceHasCamera } from '@/components/CameraView';
import { SETTINGS } from '@/constants/settingDefinitions';
import { tracksNutrition, tracksWorkouts } from '@/constants/trackingFocus';
import { CycleRepository } from '@/database/repositories/CycleRepository';
import { SettingsService } from '@/database/services/SettingsService';
import { AiService } from '@/services/AiService';
import { isCloudAvailable } from '@/services/cloud/cloudAvailability';
import { refreshOnDeviceStatus } from '@/services/localModels/onDeviceStatusStore';
import { isTextReaderRequired, textReader } from '@/services/textReader';
import { offersLabelReader } from '@/utils/offersLabelReader';
import { hasLocalAiOption } from '@/utils/onDeviceStatus';
import { isPremiumUiEnabled } from '@/utils/premium/premiumUiFlag';
import { isSupporterSellingEnabled } from '@/utils/supporter/supporterAvailability';

import type { WhatsNewContext } from './catalog';
import { offersLabelScanWithoutAi } from './labelScanWithoutAi';

async function falseOnFailure(check: () => Promise<boolean>): Promise<boolean> {
  try {
    return await check();
  } catch {
    return false;
  }
}

export async function loadWhatsNewContext(): Promise<WhatsNewContext> {
  const trackingFocus = SettingsService.get(SETTINGS.trackingFocus);
  const textReaderRefresh = textReader.refresh();
  const [
    cycleTracking,
    onDeviceAiPossible,
    dietBalance,
    trainingBalance,
    labelScanWithoutAi,
    labelReaderMissing,
  ] = await Promise.all([
    falseOnFailure(async () =>
      (await CycleRepository.cycles().fetch()).some((cycle) => cycle.isActive)
    ),
    falseOnFailure(async () => hasLocalAiOption(await refreshOnDeviceStatus())),
    falseOnFailure(async () => {
      const [focus, intuitive] = await Promise.all([
        trackingFocus,
        SettingsService.get(SETTINGS.intuitiveEatingMode),
      ]);

      return tracksNutrition(focus) && !intuitive;
    }),
    falseOnFailure(async () => tracksWorkouts(await trackingFocus)),
    falseOnFailure(async () => {
      const [focus, hasAi] = await Promise.all([
        trackingFocus,
        AiService.hasConfiguredProvider(),
        textReaderRefresh,
      ]);

      return offersLabelScanWithoutAi({
        hasCamera: readDeviceHasCamera(),
        trackingFocus: focus,
        hasAi,
        canReadText: textReader.getSnapshot(),
      });
    }),
    falseOnFailure(async () => {
      const [focus] = await Promise.all([trackingFocus, textReaderRefresh]);

      return (
        isTextReaderRequired &&
        offersLabelReader({
          hasCamera: readDeviceHasCamera(),
          trackingFocus: focus,
          hasReader: textReader.getSnapshot(),
        })
      );
    }),
  ]);

  return {
    cycleTracking,
    premium: isPremiumUiEnabled(),
    onDeviceAiPossible,
    supporter: isSupporterSellingEnabled(),
    dietBalance,
    trainingBalance,
    cloud: isCloudAvailable(),
    labelScanWithoutAi,
    labelReaderMissing,
  };
}
