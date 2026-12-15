import {
  DEFAULT_TRACKING_FOCUS,
  type TrackingFocus,
  tracksNutrition,
  tracksWorkouts,
} from '@/constants/trackingFocus';

export const NUTRITION_RESULTS_ROUTE =
  '/app/onboarding/nutrition-goals-results?aiGenerated=true&personalizedSetup=true';
export const PROFILE_ROUTE = '/app/profile';
export const AI_SETUP_ROUTE = '/app/onboarding/ai-setup';
export const PERSONALIZED_CYCLE_ROUTE = '/app/onboarding/personalized-cycle';
export const FIRST_WORKOUT_ROUTE = '/app/onboarding/first-workout';

export const COACH_PERSONA_ROUTE = '/app/onboarding/coach-persona';

export type OnboardingMethod = 'quick' | 'personalized';

const QUICK_SCREENS = [
  'preferences',
  'training',
  'goals',
  'bodyStats',
  'aiStep',
  'results',
  'firstWorkout',
] as const;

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

export function onboardingScreens(
  method: OnboardingMethod,
  focus: TrackingFocus = DEFAULT_TRACKING_FOCUS,
  path: PersonalizedPath = FULL_PERSONALIZED_PATH
): readonly PersonalizedScreen[] {
  const base: readonly PersonalizedScreen[] =
    method === 'quick' ? QUICK_SCREENS : PERSONALIZED_SCREENS;

  return base.filter(
    (screen) => isForFocus(screen, focus) && (method === 'quick' || isOnPath(screen, path))
  );
}

export function onboardingStepCount(
  method: OnboardingMethod,
  focus: TrackingFocus = DEFAULT_TRACKING_FOCUS,
  path: PersonalizedPath = FULL_PERSONALIZED_PATH
): number {
  return onboardingScreens(method, focus, path).length;
}

export function onboardingProgress(
  method: OnboardingMethod,
  focus: TrackingFocus,
  screen: PersonalizedScreen,
  path: PersonalizedPath = FULL_PERSONALIZED_PATH
): { step: number; total: number } {
  const screens = onboardingScreens(method, focus, path);
  const index = screens.indexOf(screen);
  if (index !== -1) {
    return { step: index + 1, total: screens.length };
  }

  const base: readonly PersonalizedScreen[] =
    method === 'quick' ? QUICK_SCREENS : PERSONALIZED_SCREENS;
  const rawIndex = base.indexOf(screen);
  const upToScreen = rawIndex === -1 ? [] : base.slice(0, rawIndex + 1);

  return {
    step: upToScreen.filter(
      (candidate) =>
        isForFocus(candidate, focus) && (method === 'quick' || isOnPath(candidate, path))
    ).length,
    total: screens.length,
  };
}

export function personalizedProgress(
  screen: PersonalizedScreen,
  path: PersonalizedPath = FULL_PERSONALIZED_PATH,
  focus: TrackingFocus = DEFAULT_TRACKING_FOCUS
): { step: number; total: number } {
  return onboardingProgress('personalized', focus, screen, path);
}

export const PERSONALIZED_STEP = Object.fromEntries(
  PERSONALIZED_SCREENS.map((screen) => [screen, personalizedProgress(screen).step])
) as Record<PersonalizedScreen, number>;

export const PERSONALIZED_SETUP_STEPS = onboardingStepCount('personalized', DEFAULT_TRACKING_FOCUS);

export function personalizedTotalFromParam(
  value: string | undefined,
  focus: TrackingFocus = DEFAULT_TRACKING_FOCUS
): number {
  const total = Number(value);

  return Number.isInteger(total) && total > 1 ? total : onboardingStepCount('personalized', focus);
}

export function personalizedClosingProgress(
  screen: 'results' | 'firstWorkout',
  total: number,
  focus: TrackingFocus = DEFAULT_TRACKING_FOCUS
): { step: number; total: number } {
  return { step: screen === 'results' && tracksWorkouts(focus) ? total - 1 : total, total };
}

export const personalizedResultsRoute = (total: number) =>
  `${NUTRITION_RESULTS_ROUTE}&quickTotal=${total}`;

export const personalizedFirstWorkoutRoute = (total: number) =>
  `${FIRST_WORKOUT_ROUTE}?mode=personalized&quickTotal=${total}`;

export const quickFirstWorkoutRoute = (total: number) =>
  `${FIRST_WORKOUT_ROUTE}?mode=quick&quickTotal=${total}`;

const coachPersonaRoute = (path: PersonalizedPath, focus: TrackingFocus) => {
  const { step, total } = personalizedProgress('coachPersona', path, focus);

  return `${COACH_PERSONA_ROUTE}?quickStep=${step}&quickTotal=${total}`;
};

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

export function routeAfterLocalAi(
  nextRoute: string,
  focus: TrackingFocus = DEFAULT_TRACKING_FOCUS
): string {
  if (!nextRoute.startsWith(COACH_PERSONA_ROUTE)) {
    return nextRoute;
  }

  const coachTotal = /[?&]quickTotal=(\d+)/.exec(nextRoute)?.[1];
  if (!tracksNutrition(focus)) {
    return coachTotal === undefined
      ? `${FIRST_WORKOUT_ROUTE}?mode=personalized`
      : personalizedFirstWorkoutRoute(Number(coachTotal) - 1);
  }

  return coachTotal === undefined
    ? NUTRITION_RESULTS_ROUTE
    : personalizedResultsRoute(Number(coachTotal) - 1);
}

const nextAfterCycleQuestion = (path: PersonalizedPath, focus: TrackingFocus) => {
  if (!path.aiStep) {
    return coachPersonaRoute(path, focus);
  }

  const { step, total } = personalizedProgress('aiStep', path, focus);

  return aiStepRoute(ON_DEVICE_AI_ROUTE, {
    nextRoute: coachPersonaRoute(path, focus),
    quickStep: step,
    quickTotal: total,
  });
};

const pathAfterCycleQuestion = (
  skipMusclogApi: boolean,
  cycleSetup: boolean
): PersonalizedPath => ({ cycleSetup, aiStep: !skipMusclogApi, coachPersona: true });

export const personalizedCycleSetupRoute = (
  tracking: string,
  nextRoute: string,
  skipMusclogApi = false,
  focus: TrackingFocus = DEFAULT_TRACKING_FOCUS
) => {
  const { step, total } = personalizedProgress(
    'cycleSetup',
    pathAfterCycleQuestion(skipMusclogApi, true),
    focus
  );

  return `/app/onboarding/cycle-setup?tracking=${tracking}&nextRoute=${nextRoute}&quickStep=${step}&quickTotal=${total}`;
};

export function personalizedCycleRoutes(
  skipMusclogApi: boolean,
  focus: TrackingFocus = DEFAULT_TRACKING_FOCUS
): {
  direct: string;
  afterCycle: string;
} {
  return {
    direct: nextAfterCycleQuestion(pathAfterCycleQuestion(skipMusclogApi, false), focus),
    afterCycle: nextAfterCycleQuestion(pathAfterCycleQuestion(skipMusclogApi, true), focus),
  };
}

export type ResultsContext = 'onboarding' | 'profile';

export function resolveResultsCompletion({
  context,
  hasTraining,
  focus = DEFAULT_TRACKING_FOCUS,
  isWeb,
  mode,
  total,
}: {
  context: ResultsContext;
  hasTraining: boolean;
  focus?: TrackingFocus;
  isWeb: boolean;
  mode: OnboardingMethod;
  total?: number;
}): { applyTraining: boolean; completeOnboarding: boolean; route: string } {
  if (context === 'profile') {
    return { applyTraining: false, completeOnboarding: false, route: PROFILE_ROUTE };
  }

  if (hasTraining && tracksWorkouts(focus)) {
    return {
      applyTraining: true,
      completeOnboarding: true,
      route: `${FIRST_WORKOUT_ROUTE}?mode=${mode}${mode === 'personalized' && total !== undefined ? `&quickTotal=${total}` : ''}`,
    };
  }

  return {
    applyTraining: false,
    completeOnboarding: true,
    route: isWeb ? '/app' : '/app/onboarding/health-connect?nextRoute=/app',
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
