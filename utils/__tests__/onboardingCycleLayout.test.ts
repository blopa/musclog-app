import { readFileSync } from 'node:fs';
import { join } from 'node:path';

describe('cycle setup onboarding spacing', () => {
  it('separates the unknown-length option from the numeric inputs', () => {
    const source = readFileSync(join(__dirname, '../../components/EditCycleSetupData.tsx'), 'utf8');

    expect(source).toMatch(
      /<Chip\s+label=\{t\('cycle\.complete\.unknownLength'\)\}[\s\S]*?\/>\s*<View className="mt-3 flex-row gap-4">\s*<NumericInput/
    );
  });

  it('pads the entire form inside the keyboard-aware scroll view', () => {
    const source = readFileSync(
      join(__dirname, '../../app/app/onboarding/cycle-setup.tsx'),
      'utf8'
    );
    const scaffold = readFileSync(
      join(__dirname, '../../components/onboarding/OnboardingScrollScaffold.tsx'),
      'utf8'
    );
    const scrollContent = source.slice(
      source.indexOf('<View className="px-6 pt-8">'),
      source.indexOf('</OnboardingScrollScaffold>')
    );

    // KeyboardAwareScrollView does not apply NativeWind padding reliably, so the scaffold pads
    // it through a style object and every section stays inside a padded RN View.
    expect(source).toMatch(/<OnboardingScrollScaffold\s+keyboardAware\b/);
    expect(scaffold).toMatch(
      /<KeyboardAwareScrollView[\s\S]*?contentContainerStyle=\{contentContainerStyle\}[\s\S]*?<\/KeyboardAwareScrollView>/
    );
    expect(scaffold).not.toContain('contentContainerClassName');
    expect(scrollContent).toMatch(/^<View className="px-6 pt-8">/);
    expect(scrollContent).toContain("t('onboarding.cycleSetup.title')");
    expect(scrollContent).toContain('<EditCycleSetupData');
    expect(scrollContent).toContain("t('onboarding.cycleSetup.pastPeriods.title')");
    expect(scrollContent.trimEnd()).toMatch(/<\/View>$/);
  });
});
