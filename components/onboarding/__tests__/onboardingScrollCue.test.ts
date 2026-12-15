import { readdirSync, readFileSync } from 'fs';
import { join } from 'path';

const root = join(__dirname, '..', '..', '..');
const read = (path: string) => readFileSync(join(root, path), 'utf8');

const SCROLLER = /<(ScrollView|KeyboardAwareScrollView)\b/;
const SCAFFOLD = /\bOnboarding(Scroll|Choice)Scaffold\b/;

const files = [
  ...readdirSync(join(root, 'app/app/onboarding'))
    .filter((file) => file.endsWith('.tsx'))
    .map((file) => `app/app/onboarding/${file}`),
  'components/aiOnboarding/ReviewScaffold.tsx',
];

const ownScrollers = files.filter((file) => SCROLLER.test(read(file)));
const scaffolded = files.filter((file) => SCAFFOLD.test(read(file)));

describe('the "more below" scroll cue in onboarding', () => {
  it.each(ownScrollers)('%s renders its own scroller, so it wires the cue itself', (file) => {
    const source = read(file);

    expect(source).toMatch(/\buseScrollFade\(/);
    expect(source).toContain('{FadeIndicator}');
  });

  it.each(scaffolded)('%s leaves its scroller to the shared scaffold', (file) => {
    expect(read(file)).not.toMatch(SCROLLER);
  });

  it('covers every onboarding screen that scrolls', () => {
    expect(scaffolded).toEqual(
      expect.arrayContaining([
        'app/app/onboarding/training-setup.tsx',
        'app/app/onboarding/setup-method.tsx',
        'app/app/onboarding/first-workout.tsx',
        'app/app/onboarding/coach-persona.tsx',
        'app/app/onboarding/quick-preferences.tsx',
        'app/app/onboarding/quick-goals.tsx',
        'app/app/onboarding/quick-body-stats.tsx',
        'app/app/onboarding/personalized-preferences.tsx',
        'app/app/onboarding/personalized-goals.tsx',
        'app/app/onboarding/personalized-experience.tsx',
        'app/app/onboarding/personalized-body-stats.tsx',
        'app/app/onboarding/personalized-cycle.tsx',
        'app/app/onboarding/cycle-setup.tsx',
        'app/app/onboarding/nutrition-goals.tsx',
        'app/app/onboarding/nutrition-goals-results.tsx',
        'app/app/onboarding/ai-setup.tsx',
        'app/app/onboarding/ai-provider.tsx',
        'app/app/onboarding/ai-external.tsx',
        'components/aiOnboarding/ReviewScaffold.tsx',
      ])
    );
    expect(ownScrollers).toEqual([
      'app/app/onboarding/health-connect.tsx',
      'app/app/onboarding/landing.tsx',
      'app/app/onboarding/musclog-api.tsx',
    ]);
  });

  it('keeps the shared scaffold as the one place that draws it for scaffolded screens', () => {
    const scaffold = read('components/onboarding/OnboardingScrollScaffold.tsx');

    expect(scaffold).toContain('useScrollFade(scrollRef)');
    expect(scaffold).toContain('{FadeIndicator}');
    expect(scaffold).toContain('scrollCueBottom(footerHeight)');
    expect(scaffold).toContain('onHeightChange={setFooterHeight}');
    expect(read('components/onboarding/OnboardingChoiceScaffold.tsx')).toContain(
      '<OnboardingScrollScaffold'
    );
  });
});
