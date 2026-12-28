import { SETTINGS } from '@/constants/settingDefinitions';
import { tracksNutrition } from '@/constants/trackingFocus';
import { CycleRepository } from '@/database/repositories/CycleRepository';
import { SettingsService } from '@/database/services/SettingsService';
import { refreshOnDeviceStatus } from '@/services/localModels/onDeviceStatusStore';
import { hasLocalAiOption } from '@/utils/onDeviceStatus';
import { isPremiumUiEnabled } from '@/utils/premium/premiumUiFlag';
import { isSupporterSellingEnabled } from '@/utils/supporter/supporterAvailability';

import type { WhatsNewContext } from './catalog';

export async function loadWhatsNewContext(): Promise<WhatsNewContext> {
  const onDeviceAiPossible = await refreshOnDeviceStatus().then(
    (status) => hasLocalAiOption(status),
    () => false
  );
  const dietBalance = await Promise.all([
    SettingsService.get(SETTINGS.trackingFocus),
    SettingsService.get(SETTINGS.intuitiveEatingMode),
  ]).then(
    ([focus, intuitive]) => tracksNutrition(focus) && !intuitive,
    () => false
  );
  try {
    const cycles = await CycleRepository.cycles().fetch();
    return {
      cycleTracking: cycles.some((cycle) => cycle.isActive),
      premium: isPremiumUiEnabled(),
      onDeviceAiPossible,
      supporter: isSupporterSellingEnabled(),
      dietBalance,
    };
  } catch {
    return {
      cycleTracking: false,
      premium: isPremiumUiEnabled(),
      onDeviceAiPossible,
      supporter: isSupporterSellingEnabled(),
      dietBalance,
    };
  }
}
