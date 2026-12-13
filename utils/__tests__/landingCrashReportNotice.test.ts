import fs from 'fs';
import path from 'path';

const root = path.join(__dirname, '../..');
const read = (file: string) => fs.readFileSync(path.join(root, file), 'utf8');

const localeNames = fs
  .readdirSync(path.join(root, 'lang/locales'), { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name);

describe('landing crash report notice', () => {
  it('names the Settings screen from the live labels, not from fixed text', () => {
    const landing = read('components/onboarding/LandingHero.tsx');

    expect(landing).toContain("t('onboarding.landing.crashReports', {");
    expect(landing).toContain("settings: t('settings.title')");
    expect(landing).toContain("section: t('settings.appBehaviorSettings.title')");
  });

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

  it.each(localeNames)('%s keeps both placeholders, in order, around the arrow', (locale) => {
    const { onboarding } = JSON.parse(read(`lang/locales/${locale}/onboarding.json`));
    const text: string = onboarding.landing.crashReports;

    expect(text.match(/\{\{settings\}\}/g)).toHaveLength(1);
    expect(text.match(/\{\{section\}\}/g)).toHaveLength(1);
    expect(text).toContain('{{settings}}\u00a0→ {{section}}');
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
