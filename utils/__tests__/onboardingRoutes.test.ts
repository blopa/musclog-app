import {
  AI_SETUP_ROUTE,
  COACH_PERSONA_ROUTE,
  aiSetupRoute,
  aiStepRoute,
  FULL_PERSONALIZED_PATH,
  MUSCLOG_API_ROUTE,
  NUTRITION_RESULTS_ROUTE,
  ON_DEVICE_AI_OPTIONS_ROUTE,
  ON_DEVICE_AI_ROUTE,
  onboardingProgress,
  onboardingRoute,
  onboardingScreens,
  onboardingStepCount,
  onboardingTotalFromParam,
  type OnboardingMethod,
  type PersonalizedPath,
  type PersonalizedScreen,
  PROFILE_RESULTS_ROUTE,
  PROFILE_ROUTE,
  resolveAiSetupMode,
  resolveResultsCompletion,
  routeAfter,
  routeAfterCycleQuestion,
  routeAfterLocalAi,
} from '@/utils/onboardingRoutes';
import { TRACKING_FOCUSES } from '@/constants/trackingFocus';

const param = (route: string, name: string) => new URL(route, 'https://x').searchParams.get(name);
const stepOf = (route: string) => Number(param(route, 'quickStep'));
const totalOf = (route: string) => Number(param(route, 'quickTotal'));
const nextOf = (route: string) => param(route, 'nextRoute') ?? '';

const cycleQuestion = (
  skipMusclogApi: boolean,
  cycleTracking: string,
  focus: 'both' | 'workout' | 'nutrition' = 'both'
) => routeAfterCycleQuestion(focus, { skipMusclogApi, cycleTracking });

describe('the route after the personalized cycle question', () => {
  it('goes through the Musclog AI step by default, numbered for the path the person is on', () => {
    const direct = cycleQuestion(false, 'skip');
    const setup = cycleQuestion(false, 'regular');

    expect(direct).toContain('/app/onboarding/on-device-ai?');
    expect(direct).toContain('quickStep=7&quickTotal=10');
    expect(setup.startsWith('/app/onboarding/cycle-setup?tracking=regular&nextRoute=')).toBe(true);
    expect(nextOf(setup)).toContain('quickStep=8&quickTotal=11');
  });

  it('hands the Musclog AI step on to the coach step, one step later', () => {
    expect(nextOf(cycleQuestion(false, 'skip'))).toBe(
      '/app/onboarding/coach-persona?quickStep=8&quickTotal=10'
    );
    expect(nextOf(nextOf(cycleQuestion(false, 'regular')))).toBe(
      '/app/onboarding/coach-persona?quickStep=9&quickTotal=11'
    );
  });

  it('skips the Musclog AI step when the person already chose a provider, but still asks for a coach', () => {
    expect(cycleQuestion(true, 'skip')).toBe(
      '/app/onboarding/coach-persona?quickStep=7&quickTotal=9'
    );
    expect(nextOf(cycleQuestion(true, 'regular'))).toBe(
      '/app/onboarding/coach-persona?quickStep=8&quickTotal=10'
    );
  });

  it('keeps the coach step free of nested query strings, so no screen decodes it twice', () => {
    const direct = cycleQuestion(true, 'skip');

    expect(direct).not.toContain('nextRoute');
    expect(decodeURIComponent(direct)).toBe(direct);
  });

  it('opens the cycle setup on its own step of the same total, encoding what follows it once', () => {
    const setup = cycleQuestion(false, 'regular');

    expect(stepOf(setup)).toBe(7);
    expect(totalOf(setup)).toBe(11);
    expect(setup).toContain(`nextRoute=${encodeURIComponent(nextOf(setup))}`);
  });

  it('counts the coach step in the personalized total', () => {
    expect(onboardingStepCount('personalized', 'both')).toBe(11);
  });
});

describe('onboardingProgress on a personalized path', () => {
  const flags = [true, false];
  const paths: PersonalizedPath[] = flags.flatMap((cycleSetup) =>
    flags.flatMap((aiStep) => flags.map((coachPersona) => ({ cycleSetup, aiStep, coachPersona })))
  );

  it.each(paths)('numbers each screen on %j once, from 1 to the total, with no gap', (path) => {
    const onPath = onboardingScreens('personalized', 'both', path);

    expect(
      onPath.map((screen) => onboardingProgress('personalized', 'both', screen, { path }).step)
    ).toEqual(onPath.map((_, index) => index + 1));
    expect(onboardingProgress('personalized', 'both', 'firstWorkout', { path }).total).toBe(
      onPath.length
    );
  });

  it('shows the full path until the person has answered what shortens it', () => {
    expect(onboardingProgress('personalized', 'both', 'bodyStats')).toEqual({ step: 5, total: 11 });
    expect(onboardingProgress('personalized', 'both', 'firstWorkout')).toEqual({
      step: 11,
      total: 11,
    });
  });

  it.each([
    { skipMusclogApi: false, cycleSetup: false, localAi: false },
    { skipMusclogApi: false, cycleSetup: true, localAi: false },
    { skipMusclogApi: false, cycleSetup: false, localAi: true },
    { skipMusclogApi: false, cycleSetup: true, localAi: true },
    { skipMusclogApi: true, cycleSetup: false, localAi: false },
    { skipMusclogApi: true, cycleSetup: true, localAi: false },
  ])('counts the routes from the cycle question to the first workout one by one: %j', (path) => {
    const sequence: { step: number; total: number }[] = [];
    let route = cycleQuestion(path.skipMusclogApi, path.cycleSetup ? 'regular' : 'skip');

    while (!route.startsWith(NUTRITION_RESULTS_ROUTE)) {
      sequence.push({ step: stepOf(route), total: totalOf(route) });

      if (route.startsWith(COACH_PERSONA_ROUTE)) {
        route = routeAfter('personalized', 'both', 'coachPersona', { total: totalOf(route) });
      } else if (route.startsWith(ON_DEVICE_AI_ROUTE) && path.localAi) {
        route = routeAfterLocalAi(nextOf(route), 'both');
      } else {
        route = nextOf(route);
      }
    }

    const total = totalOf(route);
    sequence.push(
      onboardingProgress('personalized', 'both', 'results', { total }),
      onboardingProgress('personalized', 'both', 'firstWorkout', { total })
    );

    const steps = sequence.map(({ step }) => step);

    expect(steps).toEqual(steps.map((_, index) => steps[0] + index));
    expect(new Set(sequence.map((entry) => entry.total)).size).toBeLessThanOrEqual(2);
    expect(steps[steps.length - 1]).toBe(total);
  });

  it('reads the total from a screen address and falls back to the full path', () => {
    expect(onboardingTotalFromParam('9', 'personalized', 'both')).toBe(9);
    expect(onboardingTotalFromParam(undefined, 'personalized', 'both')).toBe(11);
    expect(onboardingTotalFromParam('', 'personalized', 'both')).toBe(11);
    expect(onboardingTotalFromParam('abc', 'personalized', 'both')).toBe(11);
    expect(onboardingTotalFromParam('1', 'personalized', 'both')).toBe(11);
    expect(onboardingTotalFromParam(undefined, 'quick', 'both')).toBe(7);
  });

  it('puts the results one step before the first workout on both, and at the end on nutrition', () => {
    const at = (
      method: OnboardingMethod,
      focus: 'both' | 'workout' | 'nutrition',
      screen: PersonalizedScreen,
      total: number
    ) => onboardingProgress(method, focus, screen, { total });

    expect(at('personalized', 'both', 'results', 10)).toEqual({ step: 9, total: 10 });
    expect(at('personalized', 'both', 'firstWorkout', 10)).toEqual({ step: 10, total: 10 });
    expect(at('personalized', 'nutrition', 'results', 8)).toEqual({ step: 8, total: 8 });
    expect(at('personalized', 'workout', 'firstWorkout', 9)).toEqual({ step: 9, total: 9 });
  });
});

describe('routeAfter walks every flow', () => {
  const flags = [true, false];
  const paths: PersonalizedPath[] = flags.flatMap((cycleSetup) =>
    flags.flatMap((aiStep) => flags.map((coachPersona) => ({ cycleSetup, aiStep, coachPersona })))
  );
  const methods: OnboardingMethod[] = ['quick', 'personalized'];

  it.each(methods.flatMap((method) => TRACKING_FOCUSES.map((focus) => [method, focus] as const)))(
    'leads each screen of (%s, %s) to the next one and the last to the app',
    (method, focus) => {
      for (const path of method === 'quick' ? [FULL_PERSONALIZED_PATH] : paths) {
        const screens = onboardingScreens(method, focus, path);
        const options = { path, cycleTracking: 'regular' };

        screens.forEach((screen, index) => {
          const next = screens[index + 1];
          const expected =
            next === undefined ? '/app' : onboardingRoute(method, focus, next, options);

          expect(routeAfter(method, focus, screen, options)).toBe(expected);
        });
      }
    }
  );

  it.each(methods.flatMap((method) => TRACKING_FOCUSES.map((focus) => [method, focus] as const)))(
    'numbers the step of every route of (%s, %s) like its progress bar',
    (method, focus) => {
      for (const screen of onboardingScreens(method, focus)) {
        const route = onboardingRoute(method, focus, screen, { cycleTracking: 'regular' });
        const { step, total } = onboardingProgress(method, focus, screen);

        if (route.includes('quickStep=')) {
          expect(stepOf(route)).toBe(step);
        }

        if (route.includes('quickTotal=')) {
          expect(totalOf(route)).toBe(total);
        }
      }
    }
  );

  it('skips the screens a focus does not track', () => {
    expect(routeAfter('quick', 'nutrition', 'preferences')).toBe('/app/onboarding/quick-goals');
    expect(routeAfter('quick', 'workout', 'preferences')).toContain(
      '/app/onboarding/training-setup?mode=quick'
    );
    expect(routeAfter('quick', 'workout', 'training')).toBe('/app/onboarding/quick-body-stats');
    expect(routeAfter('quick', 'both', 'training')).toBe('/app/onboarding/quick-goals');
    expect(routeAfter('personalized', 'nutrition', 'preferences')).toBe(
      '/app/onboarding/personalized-experience'
    );
    expect(routeAfter('personalized', 'workout', 'experience')).toBe(
      '/app/onboarding/personalized-body-stats'
    );
    expect(routeAfter('personalized', 'both', 'experience')).toBe(
      '/app/onboarding/personalized-goals'
    );
  });

  it('hands the quick body stats to the AI step, which continues to the results or the first workout', () => {
    const toResults = routeAfter('quick', 'both', 'bodyStats');
    const toFirstWorkout = routeAfter('quick', 'workout', 'bodyStats');

    expect(toResults.startsWith(`${ON_DEVICE_AI_ROUTE}?`)).toBe(true);
    expect(nextOf(toResults)).toBe(
      '/app/onboarding/nutrition-goals-results?aiGenerated=true&quickSetup=true'
    );
    expect(nextOf(toFirstWorkout)).toBe('/app/onboarding/first-workout?mode=quick&quickTotal=5');
  });

  it('refuses a screen the method does not have', () => {
    expect(() => onboardingRoute('quick', 'both', 'experience')).toThrow();
  });
});

describe('onboardingScreens and onboardingProgress by focus', () => {
  it('returns the exact screen list and step count for each (method, focus) pair', () => {
    expect(onboardingScreens('quick', 'both')).toEqual([
      'preferences',
      'training',
      'goals',
      'bodyStats',
      'aiStep',
      'results',
      'firstWorkout',
    ]);
    expect(onboardingStepCount('quick', 'both')).toBe(7);

    expect(onboardingScreens('quick', 'workout')).toEqual([
      'preferences',
      'training',
      'bodyStats',
      'aiStep',
      'firstWorkout',
    ]);
    expect(onboardingStepCount('quick', 'workout')).toBe(5);

    expect(onboardingScreens('quick', 'nutrition')).toEqual([
      'preferences',
      'goals',
      'bodyStats',
      'aiStep',
      'results',
    ]);
    expect(onboardingStepCount('quick', 'nutrition')).toBe(5);

    expect(onboardingScreens('personalized', 'both')).toHaveLength(11);
    expect(onboardingStepCount('personalized', 'both')).toBe(11);

    const personalizedWorkout = onboardingScreens('personalized', 'workout');
    expect(personalizedWorkout).toHaveLength(9);
    expect(personalizedWorkout).not.toContain('goals');
    expect(personalizedWorkout).not.toContain('results');
    expect(onboardingStepCount('personalized', 'workout')).toBe(9);

    const personalizedNutrition = onboardingScreens('personalized', 'nutrition');
    expect(personalizedNutrition).toHaveLength(9);
    expect(personalizedNutrition).not.toContain('training');
    expect(personalizedNutrition).not.toContain('firstWorkout');
    expect(onboardingStepCount('personalized', 'nutrition')).toBe(9);
  });

  it.each([
    ['quick', 'both'],
    ['quick', 'workout'],
    ['quick', 'nutrition'],
    ['personalized', 'both'],
    ['personalized', 'workout'],
    ['personalized', 'nutrition'],
  ] as const)(
    'numbers every screen consecutively from 1 to total for (%s, %s)',
    (method, focus) => {
      const screens = onboardingScreens(method, focus);
      expect(screens.map((screen) => onboardingProgress(method, focus, screen))).toEqual(
        screens.map((_, index) => ({ step: index + 1, total: screens.length }))
      );
    }
  );

  it('builds the closing first-workout route of each method', () => {
    expect(onboardingRoute('quick', 'workout', 'firstWorkout', { total: 5 })).toBe(
      '/app/onboarding/first-workout?mode=quick&quickTotal=5'
    );
    expect(onboardingRoute('personalized', 'workout', 'firstWorkout', { total: 9 })).toBe(
      '/app/onboarding/first-workout?mode=personalized&quickTotal=9'
    );
  });

  it('uses the focus fallback when a screen address carries no total', () => {
    expect(onboardingTotalFromParam(undefined, 'personalized', 'workout')).toBe(9);
    expect(onboardingTotalFromParam(undefined, 'personalized', 'nutrition')).toBe(9);
    expect(onboardingTotalFromParam(undefined, 'personalized', 'both')).toBe(11);
  });
});

describe('resolveResultsCompletion', () => {
  const base = {
    hasTraining: true,
    isWeb: false,
    focus: 'both' as const,
    mode: 'personalized' as const,
  };

  it('finishes onboarding and goes to the first workout when training was answered', () => {
    expect(resolveResultsCompletion({ ...base, context: 'onboarding' })).toEqual({
      applyTraining: true,
      completeOnboarding: true,
      route: '/app/onboarding/first-workout?mode=personalized&quickTotal=11',
    });
    expect(resolveResultsCompletion({ ...base, context: 'onboarding', mode: 'quick' }).route).toBe(
      '/app/onboarding/first-workout?mode=quick&quickTotal=7'
    );
  });

  it('hands the personalized total on to the first workout', () => {
    expect(resolveResultsCompletion({ ...base, context: 'onboarding', total: 9 }).route).toBe(
      '/app/onboarding/first-workout?mode=personalized&quickTotal=9'
    );
    expect(
      resolveResultsCompletion({ ...base, context: 'onboarding', mode: 'quick', total: 9 }).route
    ).toBe('/app/onboarding/first-workout?mode=quick&quickTotal=9');
  });

  it('without training answers, ends on the Health prompt (native) or home (web)', () => {
    expect(
      resolveResultsCompletion({ ...base, context: 'onboarding', hasTraining: false })
    ).toEqual({
      applyTraining: false,
      completeOnboarding: true,
      route: '/app/onboarding/health-connect?nextRoute=/app',
    });
    expect(
      resolveResultsCompletion({ ...base, context: 'onboarding', hasTraining: false, isWeb: true })
        .route
    ).toBe('/app');
  });

  it('skips nutrition results when focus is workout on resolveResultsCompletion', () => {
    expect(
      resolveResultsCompletion({
        ...base,
        context: 'onboarding',
        focus: 'nutrition',
        hasTraining: true,
      })
    ).toEqual({
      applyTraining: false,
      completeOnboarding: true,
      route: '/app/onboarding/health-connect?nextRoute=/app',
    });
  });

  it('a profile update applies no training, never completes onboarding and returns to the profile', () => {
    for (const hasTraining of [true, false]) {
      expect(
        resolveResultsCompletion({ ...base, context: 'profile', hasTraining, isWeb: true })
      ).toEqual({ applyTraining: false, completeOnboarding: false, route: PROFILE_ROUTE });
    }
  });
});

describe('route constants', () => {
  it('points the profile results at the profile context', () => {
    expect(PROFILE_RESULTS_ROUTE).toContain('context=profile');
    expect(AI_SETUP_ROUTE).toBe('/app/onboarding/ai-setup');
  });
});

describe('AI setup routes', () => {
  it('carries the mode on every screen', () => {
    expect(aiSetupRoute('setup', 'onboarding')).toBe('/app/onboarding/ai-setup?mode=onboarding');
    expect(aiSetupRoute('review', 'profile')).toBe('/app/onboarding/ai-review?mode=profile');
    expect(
      aiSetupRoute('chat', 'onboarding').startsWith(AI_SETUP_ROUTE.replace('setup', 'chat'))
    ).toBe(true);
  });

  it('appends extra parameters, encoded, after the mode', () => {
    expect(aiSetupRoute('provider', 'profile', { entry: 'gemini' })).toBe(
      '/app/onboarding/ai-provider?mode=profile&entry=gemini'
    );
    expect(aiSetupRoute('provider', 'onboarding', { entry: 'a b&c' })).toBe(
      '/app/onboarding/ai-provider?mode=onboarding&entry=a%20b%26c'
    );
  });

  it('reads the mode, treating anything but profile as onboarding', () => {
    expect(resolveAiSetupMode('profile')).toBe('profile');
    expect(resolveAiSetupMode(['profile', 'onboarding'])).toBe('profile');
    expect(resolveAiSetupMode('onboarding')).toBe('onboarding');
    expect(resolveAiSetupMode('nonsense')).toBe('onboarding');
    expect(resolveAiSetupMode(undefined)).toBe('onboarding');
  });
});

describe('the AI step routes', () => {
  it('encodes the nested next route exactly once and keeps the step numbers', () => {
    const route = aiStepRoute(ON_DEVICE_AI_OPTIONS_ROUTE, {
      nextRoute: '/app/onboarding/coach-persona?quickStep=9&quickTotal=11',
      quickStep: 8,
      quickTotal: 11,
    });
    const url = new URL(route, 'https://x');

    expect(url.pathname).toBe('/app/onboarding/on-device-ai-options');
    expect(url.searchParams.get('nextRoute')).toBe(
      '/app/onboarding/coach-persona?quickStep=9&quickTotal=11'
    );
    expect(url.searchParams.get('quickStep')).toBe('8');
    expect(url.searchParams.get('quickTotal')).toBe('11');
  });

  it('omits the step numbers when there are none', () => {
    expect(aiStepRoute(MUSCLOG_API_ROUTE, { nextRoute: '/app' })).toBe(
      '/app/onboarding/musclog-api?nextRoute=%2Fapp'
    );
  });

  it('hands the personalized flow to the first screen of the AI step', () => {
    const direct = routeAfterCycleQuestion('both', {
      skipMusclogApi: false,
      cycleTracking: 'skip',
    });

    expect(direct.startsWith(`${ON_DEVICE_AI_ROUTE}?`)).toBe(true);
  });

  it('skips the coach question after local AI, routing to first-workout on workout focus and results otherwise', () => {
    expect(
      routeAfterLocalAi('/app/onboarding/coach-persona?quickStep=9&quickTotal=11', 'both')
    ).toBe(
      '/app/onboarding/nutrition-goals-results?aiGenerated=true&personalizedSetup=true&quickTotal=10'
    );
    expect(routeAfterLocalAi('/app/onboarding/coach-persona', 'both')).toBe(
      '/app/onboarding/nutrition-goals-results?aiGenerated=true&personalizedSetup=true&quickTotal=11'
    );
    expect(
      routeAfterLocalAi('/app/onboarding/coach-persona?quickStep=8&quickTotal=9', 'workout')
    ).toBe('/app/onboarding/first-workout?mode=personalized&quickTotal=8');
    expect(routeAfterLocalAi('/app/onboarding/coach-persona', 'workout')).toBe(
      '/app/onboarding/first-workout?mode=personalized&quickTotal=9'
    );
    expect(
      routeAfterLocalAi(
        '/app/onboarding/nutrition-goals-results?aiGenerated=true&quickSetup=true',
        'both'
      )
    ).toBe('/app/onboarding/nutrition-goals-results?aiGenerated=true&quickSetup=true');
    expect(routeAfterLocalAi('/app', 'both')).toBe('/app');
  });
});
