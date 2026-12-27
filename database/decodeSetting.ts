import type { SettingDefinition } from '@/constants/settingDefinitions';
import { decryptDatabaseValue } from '@/utils/encryption';

export async function decodeSetting<T>(
  setting: SettingDefinition<T>,
  raw: string | undefined
): Promise<T> {
  if (raw === undefined || (setting.encrypted && !raw)) {
    return setting.defaultValue;
  }

  if (!setting.encrypted) {
    return setting.parse(raw);
  }

  return setting.parse((await decryptDatabaseValue(raw)) || raw);
}
