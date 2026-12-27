import { readFileSync } from 'fs';
import { join } from 'path';

describe('dev seeder screenshot mode', () => {
  const source = readFileSync(join(__dirname, '..', 'seeders', 'dev.ts'), 'utf8');

  it('disables the daily water prompt only when EXPO_PUBLIC_SCREENSHOT_MODE is 1', () => {
    const guarded = source.match(
      /if \(process\.env\.EXPO_PUBLIC_SCREENSHOT_MODE === '1'\) \{\s*await SettingsService\.set\(SETTINGS\.showDailyWaterPrompt, false\);\s*\}/
    );

    expect(guarded).not.toBeNull();
    expect(source.match(/SETTINGS\.showDailyWaterPrompt/g)).toHaveLength(1);
  });
});
