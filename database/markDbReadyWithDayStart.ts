import { SETTINGS } from '@/constants/settingDefinitions';
import { markDbReady } from '@/database/dbReady';
import { SettingsService } from '@/database/services/SettingsService';
import { captureBootException } from '@/utils/bootErrorReporting';
import { setDayStartMinutes } from '@/utils/foodClock';

let followed: Promise<void> | undefined;

function subscribeToDayStart(): Promise<void> {
  return new Promise((resolve) => {
    const giveUp = (error: unknown) => {
      followed = undefined;
      captureBootException(error, 'followDayStart');
      resolve();
    };

    try {
      SettingsService.observe(SETTINGS.dayStartMinutes).subscribe({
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
  const following = followed ?? subscribeToDayStart();
  followed = following;
  await following;
  markDbReady();
}
