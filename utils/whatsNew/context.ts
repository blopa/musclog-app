import { SETTINGS } from '@/constants/settingDefinitions';
import { tracksNutrition, tracksWorkouts } from '@/constants/trackingFocus';
import { CycleRepository } from '@/database/repositories/CycleRepository';
import { SettingsService } from '@/database/services/SettingsService';
import { isCloudAvailable } from '@/services/cloud/cloudAvailability';
import { refreshOnDeviceStatus } from '@/services/localModels/onDeviceStatusStore';
import { hasLocalAiOption } from '@/utils/onDeviceStatus';
import { isPremiumUiEnabled } from '@/utils/premium/premiumUiFlag';
import { isSupporterSellingEnabled } from '@/utils/supporter/supporterAvailability';

import type { WhatsNewContext } from './catalog';

async function falseOnFailure(check: () => Promise<boolean>): Promise<boolean> {
  try {
    return await check();
  } catch {
    return false;
  }
}

export async function loadWhatsNewContext(): Promise<WhatsNewContext> {
  const trackingFocus = SettingsService.get(SETTINGS.trackingFocus);
  const [cycleTracking, onDeviceAiPossible, dietBalance, trainingBalance] = await Promise.all([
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
  ]);

  return {
    cycleTracking,
    premium: isPremiumUiEnabled(),
    onDeviceAiPossible,
    supporter: isSupporterSellingEnabled(),
    dietBalance,
    trainingBalance,
    cloud: isCloudAvailable(),
  };
}
