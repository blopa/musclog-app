import {
  AI_SETUP_ROUTE,
  aiSetupRoute,
  aiStepRoute,
  MUSCLOG_API_ROUTE,
  ON_DEVICE_AI_OPTIONS_ROUTE,
  ON_DEVICE_AI_ROUTE,
  onboardingProgress,
  onboardingScreens,
  onboardingStepCount,
  personalizedClosingProgress,
  personalizedCycleRoutes,
  personalizedCycleSetupRoute,
  personalizedFirstWorkoutRoute,
  type PersonalizedPath,
  personalizedProgress,
  personalizedResultsRoute,
  type PersonalizedScreen,
  personalizedTotalFromParam,
  PROFILE_RESULTS_ROUTE,
  PROFILE_ROUTE,
  PERSONALIZED_SETUP_STEPS,
  PERSONALIZED_STEP,
  quickFirstWorkoutRoute,
  resolveAiSetupMode,
  resolveResultsCompletion,
  routeAfterLocalAi,
} from '@/utils/onboardingRoutes';

const stepOf = (route: string) => Number(/quickStep=(\d+)/.exec(route)![1]);
const totalOf = (route: string) => Number(/quickTotal=(\d+)/.exec(route)![1]);
const nextOf = (route: string) =>
  decodeURIComponent(new URL(route, 'https://x').searchParams.get('nextRoute') ?? '');

describe('personalizedCycleRoutes', () => {
  it('goes through the Musclog AI step by default, numbered for the path the person is on', () => {
    const { direct, afterCycle } = personalizedCycleRoutes(false);

    expect(direct).toContain('/app/onboarding/on-device-ai?');
    expect(direct).toContain('quickStep=7&quickTotal=10');
    expect(afterCycle).toContain('quickStep=8&quickTotal=11');
  });

  it('hands the Musclog AI step on to the coach step, one step later', () => {
    const { direct, afterCycle } = personalizedCycleRoutes(false);

    expect(nextOf(direct)).toBe('/app/onboarding/coach-persona?quickStep=8&quickTotal=10');
    expect(nextOf(afterCycle)).toBe('/app/onboarding/coach-persona?quickStep=9&quickTotal=11');
  });

  it('skips the Musclog AI step when the person already chose a provider, but still asks for a coach', () => {
    expect(personalizedCycleRoutes(true)).toEqual({
      direct: '/app/onboarding/coach-persona?quickStep=7&quickTotal=9',
      afterCycle: '/app/onboarding/coach-persona?quickStep=8&quickTotal=10',
    });
  });

  it('keeps the coach step free of nested query strings, so no screen decodes it twice', () => {
    const { direct } = personalizedCycleRoutes(true);

    expect(direct).not.toContain('nextRoute');
    expect(decodeURIComponent(direct)).toBe(direct);
  });

  it('counts the coach step in the personalized total', () => {
    expect(PERSONALIZED_SETUP_STEPS).toBe(11);
  });

  it('numbers the screens in order, ending on the first workout', () => {
    const steps = Object.values(PERSONALIZED_STEP);

    expect(steps).toEqual([...steps].sort((a, b) => a - b));
    expect(new Set(steps).size).toBe(steps.length);
    expect(PERSONALIZED_SETUP_STEPS).toBe(PERSONALIZED_STEP.firstWorkout);
    expect(PERSONALIZED_STEP).toEqual({
      preferences: 1,
      training: 2,
      experience: 3,
      goals: 4,
      bodyStats: 5,
      cycleQuestion: 6,
      cycleSetup: 7,
      aiStep: 8,
      coachPersona: 9,
      results: 10,
      firstWorkout: 11,
    });
  });

  it('opens the cycle setup on its own step of the same total', () => {
    expect(personalizedCycleSetupRoute('regular', 'next')).toBe(
      `/app/onboarding/cycle-setup?tracking=regular&nextRoute=next&quickStep=${PERSONALIZED_STEP.cycleSetup}&quickTotal=${PERSONALIZED_SETUP_STEPS}`
    );
    expect(personalizedCycleSetupRoute('regular', 'next', true)).toBe(
      `/app/onboarding/cycle-setup?tracking=regular&nextRoute=next&quickStep=7&quickTotal=10`
    );
  });
});

describe('personalizedProgress', () => {
  const flags = [true, false];
  const paths: PersonalizedPath[] = flags.flatMap((cycleSetup) =>
    flags.flatMap((aiStep) => flags.map((coachPersona) => ({ cycleSetup, aiStep, coachPersona })))
  );
  const screens = Object.keys(PERSONALIZED_STEP) as PersonalizedScreen[];
  const screensOn = (path: PersonalizedPath) =>
    screens.filter(
      (screen) =>
        !(screen === 'cycleSetup' && !path.cycleSetup) &&
        !(screen === 'aiStep' && !path.aiStep) &&
        !(screen === 'coachPersona' && !path.coachPersona)
    );

  it.each(paths)('numbers each screen on %j once, from 1 to the total, with no gap', (path) => {
    const onPath = screensOn(path);

    expect(onPath.map((screen) => personalizedProgress(screen, path).step)).toEqual(
      onPath.map((_, index) => index + 1)
    );
    expect(personalizedProgress('firstWorkout', path).total).toBe(onPath.length);
  });

  it('shows the full path until the person has answered what shortens it', () => {
    expect(personalizedProgress('bodyStats')).toEqual({ step: 5, total: 11 });
    expect(personalizedProgress('firstWorkout')).toEqual({ step: 11, total: 11 });
  });

  it.each([
    { skipMusclogApi: false, cycleSetup: false, localAi: false },
    { skipMusclogApi: false, cycleSetup: true, localAi: false },
    { skipMusclogApi: false, cycleSetup: false, localAi: true },
    { skipMusclogApi: false, cycleSetup: true, localAi: true },
    { skipMusclogApi: true, cycleSetup: false, localAi: false },
    { skipMusclogApi: true, cycleSetup: true, localAi: false },
  ])('counts the routes from the cycle question to the first workout one by one: %j', (path) => {
    const routes = personalizedCycleRoutes(path.skipMusclogApi);
    const afterCycleQuestion = path.cycleSetup ? routes.afterCycle : routes.direct;
    const coachRoute = path.skipMusclogApi ? afterCycleQuestion : nextOf(afterCycleQuestion);
    const sequence: { step: number; total: number }[] = [];

    if (path.cycleSetup) {
      const setup = personalizedCycleSetupRoute('regular', 'next', path.skipMusclogApi);
      sequence.push({ step: stepOf(setup), total: totalOf(setup) });
    }

    if (!path.skipMusclogApi) {
      sequence.push({ step: stepOf(afterCycleQuestion), total: totalOf(afterCycleQuestion) });
    }

    const resultsRoute = path.localAi
      ? routeAfterLocalAi(coachRoute)
      : personalizedResultsRoute(totalOf(coachRoute));

    if (!path.localAi) {
      sequence.push({ step: stepOf(coachRoute), total: totalOf(coachRoute) });
    }

    const total = totalOf(resultsRoute);
    sequence.push(
      personalizedClosingProgress('results', total),
      personalizedClosingProgress('firstWorkout', total)
    );

    const steps = sequence.map(({ step }) => step);

    expect(steps).toEqual(steps.map((_, index) => steps[0] + index));
    expect(new Set(sequence.map((entry) => entry.total)).size).toBeLessThanOrEqual(2);
    expect(steps[steps.length - 1]).toBe(total);
  });

  it('reads the total from a screen address and falls back to the full path', () => {
    expect(personalizedTotalFromParam('9')).toBe(9);
    expect(personalizedTotalFromParam(undefined)).toBe(PERSONALIZED_SETUP_STEPS);
    expect(personalizedTotalFromParam('')).toBe(PERSONALIZED_SETUP_STEPS);
    expect(personalizedTotalFromParam('abc')).toBe(PERSONALIZED_SETUP_STEPS);
    expect(personalizedTotalFromParam('1')).toBe(PERSONALIZED_SETUP_STEPS);
  });

  it('puts the results one step before the first workout on both, and at the end on nutrition', () => {
    expect(personalizedClosingProgress('results', 10)).toEqual({ step: 9, total: 10 });
    expect(personalizedClosingProgress('firstWorkout', 10)).toEqual({ step: 10, total: 10 });
    expect(personalizedClosingProgress('results', 8, 'nutrition')).toEqual({ step: 8, total: 8 });
    expect(personalizedClosingProgress('firstWorkout', 9, 'workout')).toEqual({
      step: 9,
      total: 9,
    });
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

  it('builds focus-aware closing first-workout routes', () => {
    expect(quickFirstWorkoutRoute(5)).toBe('/app/onboarding/first-workout?mode=quick&quickTotal=5');
    expect(personalizedFirstWorkoutRoute(9)).toBe(
      '/app/onboarding/first-workout?mode=personalized&quickTotal=9'
    );
  });

  it('uses the focus fallback in personalizedTotalFromParam', () => {
    expect(personalizedTotalFromParam(undefined, 'workout')).toBe(9);
    expect(personalizedTotalFromParam(undefined, 'nutrition')).toBe(9);
    expect(personalizedTotalFromParam(undefined, 'both')).toBe(11);
  });
});

describe('resolveResultsCompletion', () => {
  const base = { hasTraining: true, isWeb: false, mode: 'personalized' as const };

  it('finishes onboarding and goes to the first workout when training was answered', () => {
    expect(resolveResultsCompletion({ ...base, context: 'onboarding' })).toEqual({
      applyTraining: true,
      completeOnboarding: true,
      route: '/app/onboarding/first-workout?mode=personalized',
    });
    expect(resolveResultsCompletion({ ...base, context: 'onboarding', mode: 'quick' }).route).toBe(
      '/app/onboarding/first-workout?mode=quick'
    );
  });

  it('hands the personalized total on to the first workout', () => {
    expect(resolveResultsCompletion({ ...base, context: 'onboarding', total: 9 }).route).toBe(
      '/app/onboarding/first-workout?mode=personalized&quickTotal=9'
    );
    expect(
      resolveResultsCompletion({ ...base, context: 'onboarding', mode: 'quick', total: 9 }).route
    ).toBe('/app/onboarding/first-workout?mode=quick');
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
    const { direct } = personalizedCycleRoutes(false);

    expect(direct.startsWith(`${ON_DEVICE_AI_ROUTE}?`)).toBe(true);
  });

  it('skips the coach question after local AI, routing to first-workout on workout focus and results otherwise', () => {
    expect(routeAfterLocalAi('/app/onboarding/coach-persona?quickStep=9&quickTotal=11')).toBe(
      '/app/onboarding/nutrition-goals-results?aiGenerated=true&personalizedSetup=true&quickTotal=10'
    );
    expect(routeAfterLocalAi('/app/onboarding/coach-persona')).toBe(
      '/app/onboarding/nutrition-goals-results?aiGenerated=true&personalizedSetup=true'
    );
    expect(
      routeAfterLocalAi('/app/onboarding/coach-persona?quickStep=8&quickTotal=9', 'workout')
    ).toBe('/app/onboarding/first-workout?mode=personalized&quickTotal=8');
    expect(routeAfterLocalAi('/app/onboarding/coach-persona', 'workout')).toBe(
      '/app/onboarding/first-workout?mode=personalized'
    );
    expect(
      routeAfterLocalAi('/app/onboarding/nutrition-goals-results?aiGenerated=true&quickSetup=true')
    ).toBe('/app/onboarding/nutrition-goals-results?aiGenerated=true&quickSetup=true');
    expect(routeAfterLocalAi('/app')).toBe('/app');
  });
});
