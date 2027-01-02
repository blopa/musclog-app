import { SETTINGS } from '@/constants/settingDefinitions';
import { markDbReady } from '@/database/dbReady';
import { SettingsService } from '@/database/services/SettingsService';
import { captureBootException } from '@/utils/bootErrorReporting';
import { setDayStartMinutes } from '@/utils/foodClock';

let subscription: { unsubscribe: () => void } | undefined;

function followDayStart(): Promise<void> {
  subscription?.unsubscribe();

  return new Promise((resolve) => {
    const giveUp = (error: unknown) => {
      captureBootException(error, 'followDayStart');
      resolve();
    };

    try {
      subscription = SettingsService.observe(SETTINGS.dayStartMinutes).subscribe({
        next: (minutes) => {
          setDayStartMinutes(minutes);
          resolve();
        },
        error: giveUp,
      });
    } catch (error) {
      giveUp(error);
    }
  });
}

export async function markDbReadyWithDayStart(): Promise<void> {
  await followDayStart();
  markDbReady();
}
