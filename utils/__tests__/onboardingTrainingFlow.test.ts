import fs from 'fs';
import path from 'path';

import { onboardingStepCount, routeAfter } from '@/utils/onboardingRoutes';

const read = (file: string) => fs.readFileSync(path.join(__dirname, '../..', file), 'utf8');

describe('onboarding training flow wiring', () => {
  it('sends both setups through the training screen instead of Health Connect', () => {
    expect(routeAfter('quick', 'both', 'preferences')).toContain(
      '/app/onboarding/training-setup?mode=quick'
    );
    expect(routeAfter('personalized', 'both', 'preferences')).toContain(
      '/app/onboarding/training-setup?mode=personalized'
    );
    expect(read('app/app/onboarding/quick-preferences.tsx')).toContain(
      "routeAfter('quick', trackingFocus, 'preferences')"
    );
    expect(read('app/app/onboarding/personalized-preferences.tsx')).toContain(
      "routeAfter('personalized', trackingFocus, 'preferences')"
    );
    expect(read('app/app/onboarding/quick-preferences.tsx')).not.toContain('health-connect');
    expect(read('app/app/onboarding/personalized-preferences.tsx')).not.toContain('health-connect');
  });

  it('derives step counts per focus instead of hardcoding 7 or 11', () => {
    expect(onboardingStepCount('quick', 'both')).toBe(7);
    expect(onboardingStepCount('quick', 'workout')).toBe(5);
    expect(onboardingStepCount('quick', 'nutrition')).toBe(5);
    expect(onboardingStepCount('personalized', 'both')).toBe(11);
    expect(onboardingStepCount('personalized', 'workout')).toBe(9);
    expect(onboardingStepCount('personalized', 'nutrition')).toBe(9);
  });

  it('keeps every quick and personalized screen on the shared progress helper, with no step literals left', () => {
    for (const screen of [
      'quick-preferences',
      'quick-goals',
      'quick-body-stats',
      'personalized-preferences',
      'personalized-experience',
      'personalized-goals',
      'personalized-body-stats',
      'personalized-cycle',
    ]) {
      const source = read(`app/app/onboarding/${screen}.tsx`);

      expect(source).toContain('onboardingProgress(');
      expect(source).not.toMatch(/total=\{\d+\}/);
    }
  });

  it('shows per-focus step counts on the setup-method screen using onboarding.setupMethod.steps', () => {
    const setupMethod = read('app/app/onboarding/setup-method.tsx');
    expect(setupMethod).toContain("onboardingStepCount('personalized', trackingFocus)");
    expect(setupMethod).toContain("onboardingStepCount('quick', trackingFocus)");
    expect(setupMethod).toContain("t('onboarding.setupMethod.steps'");
    expect(setupMethod).not.toContain('labelAccessory');
  });

  it('landing hands the chosen focus to setup-method and offers no skip among the focus choices', () => {
    const landing = read('app/app/onboarding/landing.tsx');
    expect(landing).toContain("pathname: '/app/onboarding/setup-method'");
    expect(landing).toContain('params: { focus }');
    expect(landing).not.toContain('onboarding-focus-skip');
    expect(landing).not.toContain('skipShowBoth');
  });

  it('landing can skip the whole setup by completing onboarding without creating a profile', () => {
    const landing = read('app/app/onboarding/landing.tsx');
    expect(landing).toContain('testID="onboarding-skip-setup"');
    expect(landing).toContain('setOnboardingCompleted(CURRENT_ONBOARDING_VERSION)');
    expect(landing).not.toContain('initializeUser');
  });

  it('landing spends the onboarding celebration when it skips setup, before opening Home, so Home draws no confetti', () => {
    const landing = read('app/app/onboarding/landing.tsx');
    const skipAt = landing.indexOf('const handleSkipSetup');
    const skip = landing.slice(skipAt, landing.indexOf('router.replace', skipAt));

    expect(skip).toContain('setOnboardingCompleted(CURRENT_ONBOARDING_VERSION)');
    expect(skip).toContain('completeActivity(ConfettiActivity.ONBOARDING_CONFIRMED)');
    expect(skip).toContain('completeActivity(ConfettiActivity.ONBOARDING_COMPLETED)');
    expect(skip.indexOf('setOnboardingCompleted')).toBeLessThan(
      skip.indexOf('completeActivity(ConfettiActivity.ONBOARDING_CONFIRMED)')
    );
  });

  it('landing shows the skip as the first full-width button above the focus choices, not in the header row', () => {
    const landing = read('app/app/onboarding/landing.tsx');
    const testIdAt = landing.indexOf('testID="onboarding-skip-setup"');
    const skip = landing.slice(landing.lastIndexOf('<Button', testIdAt), testIdAt);

    expect(testIdAt).toBeGreaterThan(landing.indexOf('<LandingHero'));
    expect(testIdAt).toBeLessThan(landing.indexOf('FOCUS_OPTIONS.map'));
    expect(skip).toContain('size="md"');
    expect(skip).toContain('width="full"');
  });

  it('landing draws the skip as an outline button with a trailing arrow, quieter than the focus cards', () => {
    const landing = read('app/app/onboarding/landing.tsx');
    const testIdAt = landing.indexOf('testID="onboarding-skip-setup"');
    const skip = landing.slice(landing.lastIndexOf('<Button', testIdAt), testIdAt);

    expect(skip).toContain('variant="outline"');
    expect(skip).toContain('icon={ArrowRight}');
    expect(skip).toContain('iconPosition="right"');
    expect(skip).not.toContain('variant="secondary"');
  });

  it('landing lists the focus choices with the default, both, first', () => {
    const landing = read('app/app/onboarding/landing.tsx');
    const order = ['both', 'workout', 'nutrition'].map((focus) =>
      landing.indexOf(`testID: 'onboarding-focus-${focus}'`)
    );
    expect(order.every((position) => position > -1)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
  });

  it('first-workout finishes onboarding through one once-only helper', () => {
    const firstWorkout = read('app/app/onboarding/first-workout.tsx');
    expect(firstWorkout.match(/finishOnboarding\(/g)).toHaveLength(1);
    expect(firstWorkout).toContain('completionPromiseRef.current = finishOnboarding(');
    expect(firstWorkout.match(/completeOnce\(/g)?.length).toBeGreaterThanOrEqual(2);
  });

  it('counts the closing step properly for both results and first-workout', () => {
    const results = read('app/app/onboarding/nutrition-goals-results.tsx');
    expect(results).toContain("onboardingProgress(setupMode, trackingFocus, 'results', {");
    expect(results).toContain(
      'onboardingTotalFromParam(params.quickTotal, setupMode, trackingFocus)'
    );
    expect(results).toContain("isPersonalizedSetup ? 'personalized' : 'quick'");
    expect(results).toContain(
      '<QuickSetupProgressBar current={resultsProgress.step} total={resultsProgress.total} />'
    );
    const firstWorkout = read('app/app/onboarding/first-workout.tsx');
    expect(firstWorkout).toContain('onboardingTotalFromParam(quickTotal, mode, focus)');
    expect(firstWorkout).toContain(
      '<QuickSetupProgressBar current={totalSteps} total={totalSteps}'
    );
  });

  it('completes onboarding through finishOnboarding on both results and first-workout', () => {
    expect(read('app/app/onboarding/nutrition-goals-results.tsx')).toContain('finishOnboarding(');
    expect(read('app/app/onboarding/first-workout.tsx')).toContain('finishOnboarding(');
    const completion = read('services/onboardingCompletion.ts');
    expect(completion).toContain('applyTrainingSetup(training, focus)');
    expect(completion).toContain('setOnboardingCompleted(CURRENT_ONBOARDING_VERSION)');
    expect(completion).toContain('resolveResultsCompletion({');
  });

  it('keeps a profile update from finishing onboarding or applying training', () => {
    const results = read('app/app/onboarding/nutrition-goals-results.tsx');
    expect(results).toContain("params.context === 'profile'");
    expect(results).toContain('nutritionGoals.keepCurrentTargets');
  });

  it('holds the health prompt until a workout summary consumes it', () => {
    expect(read('app/app/onboarding/first-workout.tsx')).toContain('HEALTH_CONNECT_PROMPT_PENDING');
    const summary = read('app/app/workout/workout-summary.tsx');
    expect(summary).toContain('HEALTH_CONNECT_PROMPT_PENDING');
    expect(summary).toContain('removeItem(HEALTH_CONNECT_PROMPT_PENDING)');
  });
});
