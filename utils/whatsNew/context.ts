import { readDeviceHasCamera } from '@/components/CameraView';
import { SETTINGS } from '@/constants/settingDefinitions';
import type { TrackingFocus } from '@/constants/trackingFocus';
import { CycleRepository } from '@/database/repositories/CycleRepository';
import { SettingsService } from '@/database/services/SettingsService';
import { AiService } from '@/services/AiService';
import { refreshOnDeviceStatus } from '@/services/localModels/onDeviceStatusStore';
import { textReader } from '@/services/textReader';
import { handleError } from '@/utils/handleError';
import { hasLocalAiOption } from '@/utils/onDeviceStatus';

import { buildWhatsNewContext } from './buildContext';
import type { WhatsNewContext } from './catalog';

async function readFact<T>(read: () => Promise<T>, fallback: T): Promise<T> {
  try {
    return await read();
  } catch (error) {
    handleError(error, 'whatsNew.loadContext', { showSnackbar: false });
    return fallback;
  }
}

export async function loadWhatsNewContext({
  isNutritionLocked = false,
}: { isNutritionLocked?: boolean } = {}): Promise<WhatsNewContext> {
  const [
    cycleTracking,
    onDeviceAiPossible,
    trackingFocus,
    hidesIntake,
    hasAi,
    canReadText,
    hasCamera,
  ] = await Promise.all([
    readFact(
      async () => (await CycleRepository.cycles().fetch()).some((cycle) => cycle.isActive),
      false
    ),
    readFact(async () => hasLocalAiOption(await refreshOnDeviceStatus()), false),
    readFact<TrackingFocus | null>(async () => SettingsService.get(SETTINGS.trackingFocus), null),
    readFact<boolean | null>(
      async () => isNutritionLocked || SettingsService.get(SETTINGS.intuitiveEatingMode),
      null
    ),
    readFact<boolean | null>(async () => AiService.hasConfiguredProvider(), null),
    readFact<boolean | null>(async () => {
      await textReader.refresh();

      return textReader.getSnapshot();
    }, null),
    readFact(async () => readDeviceHasCamera(), false),
  ]);

  return buildWhatsNewContext({
    cycleTracking,
    onDeviceAiPossible,
    trackingFocus,
    hidesIntake,
    hasAi,
    canReadText,
    hasCamera,
  });
}
