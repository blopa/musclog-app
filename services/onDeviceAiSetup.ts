import { VOICE_ROUTER_SELECTION } from '@/constants/localModels';
import { SETTINGS } from '@/constants/settingDefinitions';
import { SettingsService } from '@/database/services/SettingsService';
import { localModelStore, localRouterStore } from '@/services/localModels/modelStore';
import { refreshOnDeviceStatus } from '@/services/localModels/onDeviceStatusStore';
import { handleError } from '@/utils/handleError';
import type { LocalModelSelection } from '@/utils/localModels/install';
import type { OnDeviceEngineChoice } from '@/utils/onDeviceEngine';

async function saved(context: string, change: () => Promise<void>): Promise<boolean> {
  try {
    await change();

    return true;
  } catch (error) {
    handleError(error, context, { showSnackbar: false });

    return false;
  }
}

export function enableOnDeviceAi(
  engine: Exclude<OnDeviceEngineChoice, 'auto'>,
  options: { download?: LocalModelSelection; smartRouting?: boolean } = {}
): Promise<boolean> {
  return saved('onDeviceAi.enable', async () => {
    await SettingsService.enableOnDeviceAi(engine);
    if (options.download) {
      void localModelStore.start(options.download);
    }

    if (options.smartRouting) {
      void localRouterStore.start(VOICE_ROUTER_SELECTION);
    }

    await refreshOnDeviceStatus();
  });
}

export function disableOnDeviceAi(): Promise<boolean> {
  return saved('onDeviceAi.disable', async () => {
    await SettingsService.set(SETTINGS.useOnDeviceAi, false);
    await refreshOnDeviceStatus();
  });
}

export function setOnDeviceEngine(engine: Exclude<OnDeviceEngineChoice, 'auto'>): Promise<boolean> {
  return saved('onDeviceAi.engine', async () => {
    await SettingsService.set(SETTINGS.onDeviceEngine, engine);
    await refreshOnDeviceStatus();
  });
}
