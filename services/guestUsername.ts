import { SETTINGS } from '@/constants/settingDefinitions';
import type { Gender } from '@/database/models/User';
import { SettingsService } from '@/database/services/SettingsService';
import { getDefaultUsernameForGender } from '@/utils/usernameUtils';

export async function ensureGuestUsername(): Promise<string> {
  const stored = await SettingsService.get(SETTINGS.guestUsername);
  if (stored) {
    return stored;
  }

  const generated = getDefaultUsernameForGender('other');
  await SettingsService.set(SETTINGS.guestUsername, generated);

  return generated;
}

export async function initialUsername(gender: Gender): Promise<string> {
  const stored = await SettingsService.get(SETTINGS.guestUsername);

  return stored || getDefaultUsernameForGender(gender);
}
