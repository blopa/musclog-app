import { SETTINGS } from '@/constants/settingDefinitions';
import { SettingsService } from '@/database/services/SettingsService';
import { UserService } from '@/database/services/UserService';
import { isUnderCloudAiAge } from '@/utils/ageGate';

export async function isCloudAiBlockedForAge(): Promise<boolean> {
  const user = await UserService.getCurrentUser();

  return isUnderCloudAiAge(user?.dateOfBirth);
}

export async function enforceCloudAiAge(): Promise<void> {
  if (!(await isCloudAiBlockedForAge())) {
    return;
  }

  if (await SettingsService.get(SETTINGS.useMusclogFreeTier)) {
    await SettingsService.set(SETTINGS.useMusclogFreeTier, false);
  }

  if (await SettingsService.get(SETTINGS.useHostedAi)) {
    await SettingsService.set(SETTINGS.useHostedAi, false);
  }
}
