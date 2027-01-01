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
    const modal = read('components/modals/PrivacySettingsModal.tsx');

    expect(settings).toMatch(
      /'settings\.privacySettings\.title'[\s\S]{0,400}setPrivacySettingsVisible\(true\)/
    );
    expect(settings).toMatch(/<PrivacySettingsModal\s+visible=\{isPrivacySettingsVisible\}/);
    expect(modal).toContain("t('settings.advancedSettings.anonymousBugReport')");
    expect(modal).toContain("t('settings.privacySettings.crashReports')");
  });

  it.each(localeNames)(
    '%s privacy policy names the screen that holds the switch, as the app labels it',
    (locale) => {
      const { website } = JSON.parse(read(`lang/locales/${locale}/website.json`));
      const { settings } = JSON.parse(read(`lang/locales/${locale}/settings.json`));
      const policy: string = website.privacy.sections.crashReports.content;

      expect(policy).toContain(`→ ${settings.privacySettings.title}`);
      expect(policy).toContain(settings.advancedSettings.anonymousBugReport);
      expect(policy).not.toContain(`→ ${settings.advancedSettings.title}`);
    }
  );
});
