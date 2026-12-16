import type { Href } from 'expo-router';

import { type TrackingFocus, tracksNutrition, tracksWorkouts } from '@/constants/trackingFocus';

export const NUTRITION_RESULTS_ROUTE =
  '/app/onboarding/nutrition-goals-results?aiGenerated=true&personalizedSetup=true';
export const PROFILE_ROUTE = '/app/profile';
export const SETUP_METHOD_ROUTE = '/app/onboarding/setup-method';
const HOME_ROUTE = '/app';
export const AI_SETUP_ROUTE = '/app/onboarding/ai-setup';
export const PERSONALIZED_CYCLE_ROUTE = '/app/onboarding/personalized-cycle';
export const FIRST_WORKOUT_ROUTE = '/app/onboarding/first-workout';

export const COACH_PERSONA_ROUTE = '/app/onboarding/coach-persona';

export const toHref = (route: string) => route as Href;

export type OnboardingMethod = 'quick' | 'personalized';

// The quick setup asks only what the plan cannot do without: goals, body (filled by Health when it
// can), results, then the starter plan. Units come from the locale and the AI is offered later.
const QUICK_SCREENS = ['goals', 'bodyStats', 'results', 'firstWorkout'] as const;

const PERSONALIZED_SCREENS = [
  'preferences',
  'training',
  'experience',
  'goals',
  'bodyStats',
  'cycleQuestion',
  'cycleSetup',
  'aiStep',
  'coachPersona',
  'results',
  'firstWorkout',
] as const;

export type PersonalizedScreen = (typeof PERSONALIZED_SCREENS)[number];

export type PersonalizedPath = {
  cycleSetup: boolean;
  aiStep: boolean;
  coachPersona: boolean;
};

export const FULL_PERSONALIZED_PATH: PersonalizedPath = {
  cycleSetup: true,
  aiStep: true,
  coachPersona: true,
};

const OPTIONAL_SCREEN_FLAGS: Partial<Record<PersonalizedScreen, keyof PersonalizedPath>> = {
  cycleSetup: 'cycleSetup',
  aiStep: 'aiStep',
  coachPersona: 'coachPersona',
};

const isOnPath = (screen: PersonalizedScreen, path: PersonalizedPath): boolean => {
  const flag = OPTIONAL_SCREEN_FLAGS[screen];

  return flag === undefined || path[flag];
};

const isForFocus = (screen: PersonalizedScreen, focus: TrackingFocus): boolean => {
  if (!tracksWorkouts(focus) && (screen === 'training' || screen === 'firstWorkout')) {
    return false;
  }

  if (!tracksNutrition(focus) && (screen === 'goals' || screen === 'results')) {
    return false;
  }

  return true;
};

export type FlowOptions = {
  path?: PersonalizedPath;
  total?: number;
};

const baseScreens = (method: OnboardingMethod): readonly PersonalizedScreen[] =>
  method === 'quick' ? QUICK_SCREENS : PERSONALIZED_SCREENS;

const isIncluded = (
  screen: PersonalizedScreen,
  method: OnboardingMethod,
  focus: TrackingFocus,
  path: PersonalizedPath
) => isForFocus(screen, focus) && (method === 'quick' || isOnPath(screen, path));

export function onboardingScreens(
  method: OnboardingMethod,
  focus: TrackingFocus,
  path: PersonalizedPath = FULL_PERSONALIZED_PATH
): readonly PersonalizedScreen[] {
  return baseScreens(method).filter((screen) => isIncluded(screen, method, focus, path));
}

export function onboardingStepCount(
  method: OnboardingMethod,
  focus: TrackingFocus,
  path: PersonalizedPath = FULL_PERSONALIZED_PATH
): number {
  return onboardingScreens(method, focus, path).length;
}

export function onboardingProgress(
  method: OnboardingMethod,
  focus: TrackingFocus,
  screen: PersonalizedScreen,
  { path = FULL_PERSONALIZED_PATH, total }: FlowOptions = {}
): { step: number; total: number } {
  const base = baseScreens(method);
  const screensAfter = base
    .slice(base.indexOf(screen) + 1)
    .filter((candidate) => isIncluded(candidate, method, focus, path)).length;
  const flowTotal = total ?? onboardingStepCount(method, focus, path);

  return { step: flowTotal - screensAfter, total: flowTotal };
}

export function onboardingTotalFromParam(
  value: string | undefined,
  method: OnboardingMethod,
  focus: TrackingFocus
): number {
  const total = Number(value);

  return Number.isInteger(total) && total > 1 ? total : onboardingStepCount(method, focus);
}

export const ON_DEVICE_AI_ROUTE = '/app/onboarding/on-device-ai';
export const ON_DEVICE_AI_OPTIONS_ROUTE = '/app/onboarding/on-device-ai-options';
export const MUSCLOG_API_ROUTE = '/app/onboarding/musclog-api';

export type AiStepParams = {
  nextRoute: string;
  quickStep?: number;
  quickTotal?: number;
};

export function aiStepRoute(
  screen: typeof ON_DEVICE_AI_ROUTE | typeof ON_DEVICE_AI_OPTIONS_ROUTE | typeof MUSCLOG_API_ROUTE,
  { nextRoute, quickStep, quickTotal }: AiStepParams
): string {
  const step = quickStep != null ? `&quickStep=${quickStep}` : '';
  const total = quickTotal != null ? `&quickTotal=${quickTotal}` : '';

  return `${screen}?nextRoute=${encodeURIComponent(nextRoute)}${step}${total}`;
}

type ScreenRouteInput = {
  step: number;
  total: number;
  next: () => string;
  cycleTracking: string | undefined;
};

type ScreenRoute = (input: ScreenRouteInput) => string;

const stepParams = ({ step, total }: ScreenRouteInput) => `quickStep=${step}&quickTotal=${total}`;

const aiStepScreenRoute: ScreenRoute = (input) =>
  aiStepRoute(ON_DEVICE_AI_ROUTE, {
    nextRoute: input.next(),
    quickStep: input.step,
    quickTotal: input.total,
  });

export const QUICK_BODY_STATS_ROUTE = '/app/onboarding/quick-body-stats';

const QUICK_ROUTES = {
  goals: () => '/app/onboarding/quick-goals',
  bodyStats: () => QUICK_BODY_STATS_ROUTE,
  results: () => '/app/onboarding/nutrition-goals-results?aiGenerated=true&quickSetup=true',
  firstWorkout: ({ total }) => `${FIRST_WORKOUT_ROUTE}?mode=quick&quickTotal=${total}`,
} satisfies Record<(typeof QUICK_SCREENS)[number], ScreenRoute>;

const PERSONALIZED_ROUTES = {
  preferences: () => '/app/onboarding/personalized-preferences',
  training: (input) => `/app/onboarding/training-setup?mode=personalized&${stepParams(input)}`,
  experience: () => '/app/onboarding/personalized-experience',
  goals: () => '/app/onboarding/personalized-goals',
  bodyStats: () => '/app/onboarding/personalized-body-stats',
  cycleQuestion: () => PERSONALIZED_CYCLE_ROUTE,
  cycleSetup: (input) =>
    `/app/onboarding/cycle-setup?tracking=${input.cycleTracking ?? ''}&nextRoute=${encodeURIComponent(input.next())}&${stepParams(input)}`,
  aiStep: aiStepScreenRoute,
  coachPersona: (input) => `${COACH_PERSONA_ROUTE}?${stepParams(input)}`,
  results: ({ total }) => `${NUTRITION_RESULTS_ROUTE}&quickTotal=${total}`,
  firstWorkout: ({ total }) => `${FIRST_WORKOUT_ROUTE}?mode=personalized&quickTotal=${total}`,
} satisfies Record<PersonalizedScreen, ScreenRoute>;

export type RouteOptions = FlowOptions & { cycleTracking?: string };

export function onboardingRoute(
  method: OnboardingMethod,
  focus: TrackingFocus,
  screen: PersonalizedScreen,
  options: RouteOptions = {}
): string {
  const routes: Partial<Record<PersonalizedScreen, ScreenRoute>> =
    method === 'quick' ? QUICK_ROUTES : PERSONALIZED_ROUTES;
  const route = routes[screen];
  if (!route) {
    throw new Error(`The ${method} onboarding has no ${screen} screen`);
  }

  return route({
    ...onboardingProgress(method, focus, screen, options),
    next: () => routeAfter(method, focus, screen, options),
    cycleTracking: options.cycleTracking,
  });
}

export function routeAfter(
  method: OnboardingMethod,
  focus: TrackingFocus,
  screen: PersonalizedScreen,
  options: RouteOptions = {}
): string {
  const path = options.path ?? FULL_PERSONALIZED_PATH;
  const base = baseScreens(method);
  const next = base
    .slice(base.indexOf(screen) + 1)
    .find((candidate) => isIncluded(candidate, method, focus, path));

  return next === undefined ? HOME_ROUTE : onboardingRoute(method, focus, next, options);
}

export function routeAfterLocalAi(nextRoute: string, focus: TrackingFocus): string {
  if (!nextRoute.startsWith(COACH_PERSONA_ROUTE)) {
    return nextRoute;
  }

  const coachTotal = Number(/[?&]quickTotal=(\d+)/.exec(nextRoute)?.[1]);

  return routeAfter('personalized', focus, 'coachPersona', {
    total: Number.isInteger(coachTotal) ? coachTotal - 1 : undefined,
  });
}

export function routeAfterCycleQuestion(
  focus: TrackingFocus,
  { skipMusclogApi, cycleTracking }: { skipMusclogApi: boolean; cycleTracking: string }
): string {
  const path: PersonalizedPath = {
    cycleSetup: cycleTracking !== 'skip',
    aiStep: !skipMusclogApi,
    coachPersona: true,
  };

  return routeAfter('personalized', focus, 'cycleQuestion', { path, cycleTracking });
}

export function resolveResultsCompletion({
  hasTraining,
  focus,
  isWeb,
  mode,
  total,
}: {
  hasTraining: boolean;
  focus: TrackingFocus;
  isWeb: boolean;
  mode: OnboardingMethod;
  total?: number;
}): { applyTraining: boolean; route: string } {
  if (mode === 'quick') {
    // Health was asked on the body screen and the gym and plan are created by the starter-plan
    // screen, so quick never applies training here nor opens the Health screen.
    return {
      applyTraining: false,
      route: tracksWorkouts(focus)
        ? onboardingRoute(mode, focus, 'firstWorkout', { total })
        : HOME_ROUTE,
    };
  }

  if (hasTraining && tracksWorkouts(focus)) {
    return {
      applyTraining: true,
      route: onboardingRoute(mode, focus, 'firstWorkout', { total }),
    };
  }

  return {
    applyTraining: false,
    route: isWeb ? HOME_ROUTE : '/app/onboarding/health-connect?nextRoute=/app',
  };
}

export const PROFILE_RESULTS_ROUTE =
  '/app/onboarding/nutrition-goals-results?aiGenerated=true&context=profile';

export type AiSetupScreen = 'setup' | 'provider' | 'chat' | 'external' | 'review';
export type AiSetupMode = 'onboarding' | 'profile';

export function aiSetupRoute(
  screen: AiSetupScreen,
  mode: AiSetupMode,
  params: Record<string, string> = {}
): string {
  const extra = Object.entries(params)
    .map(([key, value]) => `&${encodeURIComponent(key)}=${encodeURIComponent(value)}`)
    .join('');

  return `/app/onboarding/ai-${screen}?mode=${mode}${extra}`;
}

export function resolveAiSetupMode(param: string | string[] | undefined): AiSetupMode {
  return (Array.isArray(param) ? param[0] : param) === 'profile' ? 'profile' : 'onboarding';
}
