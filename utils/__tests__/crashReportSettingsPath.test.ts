import fs from 'fs';
import path from 'path';

const root = path.join(__dirname, '../..');
const read = (file: string) => fs.readFileSync(path.join(root, file), 'utf8');

const localeNames = fs
  .readdirSync(path.join(root, 'lang/locales'), { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name);

describe('crash report switch in the privacy policy', () => {
  it('points at the Settings screen that really holds the switch', () => {
    const settings = read('app/app/(tabs)/settings.tsx');
    const modal = read('components/modals/AdvancedSettingsModal.tsx');

    expect(settings).toMatch(
      /t\('settings\.appBehaviorSettings\.title'\),[\s\S]{0,120}setAppBehaviorSettingsVisible\(true\)/
    );
    expect(settings).toMatch(/<AdvancedSettingsModal\s+visible=\{isAppBehaviorSettingsVisible\}/);
    expect(modal).toContain("t('settings.advancedSettings.anonymousBugReport')");
    expect(modal).toContain("t('settings.advancedSettings.privacyDiagnostics')");
  });

  it.each(localeNames)(
    '%s privacy policy names the screen that holds the switch, as the app labels it',
    (locale) => {
      const { website } = JSON.parse(read(`lang/locales/${locale}/website.json`));
      const { settings } = JSON.parse(read(`lang/locales/${locale}/settings.json`));
      const policy: string = website.privacy.sections.crashReports.content;

      expect(policy).toContain(`→ ${settings.appBehaviorSettings.title}`);
      expect(policy).toContain(settings.advancedSettings.anonymousBugReport);
      expect(policy).not.toContain(`→ ${settings.advancedSettings.title}`);
    }
  );
});
