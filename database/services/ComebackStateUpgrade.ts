import { SETTINGS } from '@/constants/settingDefinitions';
import { ComebackProgressService } from '@/database/services/ComebackProgressService';
import { SettingsService } from '@/database/services/SettingsService';
import { reconcileComebackWeeks } from '@/utils/comeback/adaptiveComeback';
import { upgradeLegacyComeback } from '@/utils/comeback/legacyComebackUpgrade';

export class ComebackStateUpgrade {
  static async run(now: number = Date.now()): Promise<boolean> {
    const raw = await SettingsService.getRaw(SETTINGS.comebackState);
    const upgraded = raw ? upgradeLegacyComeback(raw, now) : null;
    if (!upgraded) {
      return false;
    }

    const { workoutAt, foodAt } = await ComebackProgressService.attendance(upgraded.startedAt, now);
    await SettingsService.set(
      SETTINGS.comebackState,
      reconcileComebackWeeks(upgraded, now, workoutAt, foodAt)
    );

    return true;
  }
}
