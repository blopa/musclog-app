export const NUTRITION_RESULTS_ROUTE =
  '/app/onboarding/nutrition-goals-results?aiGenerated=true&personalizedSetup=true';
export const PROFILE_ROUTE = '/app/profile';
export const AI_SETUP_ROUTE = '/app/onboarding/ai-setup';
export const PERSONALIZED_CYCLE_ROUTE = '/app/onboarding/personalized-cycle';

export const COACH_PERSONA_ROUTE = '/app/onboarding/coach-persona';

export const PERSONALIZED_STEP = {
  preferences: 1,
  training: 2,
  experience: 3,
  goals: 4,
  bodyStats: 5,
  cycleQuestion: 7,
  cycleSetup: 8,
  results: 10,
  firstWorkout: 11,
} as const;

export const PERSONALIZED_SETUP_STEPS = PERSONALIZED_STEP.firstWorkout;

const coachPersonaRoute = (quickStep: number) =>
  `${COACH_PERSONA_ROUTE}?quickStep=${quickStep}&quickTotal=${PERSONALIZED_SETUP_STEPS}`;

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

export function routeAfterLocalAi(nextRoute: string): string {
  return nextRoute.startsWith(COACH_PERSONA_ROUTE) ? NUTRITION_RESULTS_ROUTE : nextRoute;
}

const musclogApiRoute = (quickStep: number) =>
  aiStepRoute(ON_DEVICE_AI_ROUTE, {
    nextRoute: coachPersonaRoute(quickStep + 1),
    quickStep,
    quickTotal: PERSONALIZED_SETUP_STEPS,
  });

export const personalizedCycleSetupRoute = (tracking: string, nextRoute: string) =>
  `/app/onboarding/cycle-setup?tracking=${tracking}&nextRoute=${nextRoute}&quickStep=${PERSONALIZED_STEP.cycleSetup}&quickTotal=${PERSONALIZED_SETUP_STEPS}`;

export function personalizedCycleRoutes(skipMusclogApi: boolean): {
  direct: string;
  afterCycle: string;
} {
  const afterQuestion = PERSONALIZED_STEP.cycleQuestion + 1;
  const afterSetup = PERSONALIZED_STEP.cycleSetup + 1;

  return skipMusclogApi
    ? { direct: coachPersonaRoute(afterQuestion), afterCycle: coachPersonaRoute(afterSetup) }
    : { direct: musclogApiRoute(afterQuestion), afterCycle: musclogApiRoute(afterSetup) };
}

export type ResultsContext = 'onboarding' | 'profile';

export function resolveResultsCompletion({
  context,
  hasTraining,
  isWeb,
  mode,
}: {
  context: ResultsContext;
  hasTraining: boolean;
  isWeb: boolean;
  mode: 'quick' | 'personalized';
}): { applyTraining: boolean; completeOnboarding: boolean; route: string } {
  if (context === 'profile') {
    return { applyTraining: false, completeOnboarding: false, route: PROFILE_ROUTE };
  }

  if (hasTraining) {
    return {
      applyTraining: true,
      completeOnboarding: true,
      route: `/app/onboarding/first-workout?mode=${mode}`,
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
