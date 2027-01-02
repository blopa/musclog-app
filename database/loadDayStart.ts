import { SETTINGS } from '@/constants/settingDefinitions';
import { SettingsService } from '@/database/services/SettingsService';
import { captureBootException } from '@/utils/bootErrorReporting';
import { setDayStartMinutes } from '@/utils/foodClock';

export async function loadDayStart(): Promise<void> {
  try {
    setDayStartMinutes(await SettingsService.get(SETTINGS.dayStartMinutes));
  } catch (error) {
    captureBootException(error, 'loadDayStart');
  }
}
