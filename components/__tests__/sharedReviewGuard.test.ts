import { readdirSync, readFileSync } from 'fs';
import { join, relative } from 'path';

const ROOT = join(__dirname, '..', '..');
const SOURCE_DIRS = [
  'app',
  'components',
  'context',
  'database',
  'hooks',
  'services',
  'utils',
  'widgets',
];
const NOT_APP_CODE = /__tests__|__mocks__|\.stories\.|^database\/seeders\/|^app\/app\/test\//;

type Use = { review: string; screen: string } | { through: string } | { withoutReview: string };

type Guarded = { kind: 'function' | 'method'; users: Record<string, Use> };

const CAMERA = { review: 'LogMealModal', screen: 'components/modals/SmartCameraModal.tsx' };
const COACH_FOOD = { review: 'LogMealModal', screen: 'components/modals/CoachModal.tsx' };
const COACH_PLAN = {
  review: 'WorkoutPlanReviewModal',
  screen: 'components/coach/CoachPlanReviewHost.tsx',
};
const COACH_MEALS = {
  review: 'MealPlanReviewModal',
  screen: 'components/coach/CoachPlanReviewHost.tsx',
};
const EXTERNAL_FOOD = {
  review: 'LogMealModal',
  screen: 'components/modals/ExternalFoodLogModal.tsx',
};
const GENERATED_MEAL = {
  review: 'GeneratedMealModal',
  screen: 'components/modals/MyMealsModal.tsx',
};

const GUARDED: Record<string, Guarded> = {
  logTrackedMeal: {
    kind: 'function',
    users: {
      'components/camera/useMealCameraSession.ts': CAMERA,
      'components/modals/ExternalFoodLogModal.tsx': EXTERNAL_FOOD,
      'context/VoiceCommandContext.tsx': {
        review: 'LogMealModal',
        screen: 'components/modals/VoiceCommandModal.tsx',
      },
      'hooks/useChatMessages.ts': COACH_FOOD,
    },
  },
  logTrackedMeals: {
    kind: 'function',
    users: {
      'components/modals/ExternalFoodLogModal.tsx': {
        review: 'FoodDayReviewModal',
        screen: 'components/modals/ExternalFoodLogModal.tsx',
      },
    },
  },
  logCustomMeal: { kind: 'method', users: {} },
  logCustomMealsBatch: { kind: 'method', users: {} },
  saveGeneratedMeal: {
    kind: 'function',
    users: {
      'hooks/useGenerateMealFromAi.ts': GENERATED_MEAL,
      'utils/nutritionAI.ts': { through: 'saveMealPlan' },
    },
  },
  saveMealPlan: { kind: 'function', users: { 'hooks/useChatMessages.ts': COACH_MEALS } },
  saveWorkoutPlan: {
    kind: 'function',
    users: {
      'app/app/(tabs)/workout/workouts.tsx': {
        review: 'WorkoutPlanReviewModal',
        screen: 'app/app/(tabs)/workout/workouts.tsx',
      },
      'app/app/onboarding/first-workout.tsx': {
        review: 'WorkoutPlanReviewModal',
        screen: 'app/app/onboarding/first-workout.tsx',
      },
      'components/modals/ExternalWorkoutPlanModal.tsx': {
        review: 'WorkoutPlanDraftReview',
        screen: 'components/modals/ExternalWorkoutPlanModal.tsx',
      },
      'components/modals/GenerateWorkoutWithAiModal.tsx': {
        review: 'WorkoutPlanDraftReview',
        screen: 'components/modals/GenerateWorkoutWithAiModal.tsx',
      },
      'hooks/useChatMessages.ts': COACH_PLAN,
    },
  },
  createPlanWithTemplates: {
    kind: 'method',
    users: { 'utils/workoutAI.ts': { through: 'saveWorkoutPlan' } },
  },
  createWorkoutsFromJsonTemplate: {
    kind: 'method',
    users: {
      'app/app/onboarding/first-workout.tsx': {
        withoutReview:
          'Add plan saves the bundled program shown on the screen; Review exercises is optional.',
      },
      'services/comebackSetup.ts': {
        withoutReview: 'Accepting a comeback creates the bundled short program that setup picked.',
      },
    },
  },
  importShareEnvelope: {
    kind: 'function',
    users: {
      'components/modals/ExternalWorkoutPlanModal.tsx': {
        review: 'ShareImportPanel',
        screen: 'components/modals/ExternalWorkoutPlanModal.tsx',
      },
      'components/modals/OpticalReceiveModal.tsx': {
        review: 'ShareImportPanel',
        screen: 'components/modals/OpticalReceiveModal.tsx',
      },
      'components/modals/ShareLinkImportModal.tsx': {
        review: 'ShareImportPanel',
        screen: 'components/modals/ShareLinkImportModal.tsx',
      },
    },
  },
  trackMeal: {
    kind: 'function',
    users: {
      'hooks/chatIntentionRunners.ts': COACH_FOOD,
      'hooks/useGenerateMealFromAi.ts': GENERATED_MEAL,
    },
  },
  estimateNutritionFromPhoto: {
    kind: 'function',
    users: {
      'components/camera/useMealPhotoEstimate.ts': CAMERA,
      'hooks/useGenerateMealFromAi.ts': GENERATED_MEAL,
    },
  },
  generateMealPlan: {
    kind: 'function',
    users: { 'hooks/chatIntentionRunners.ts': COACH_MEALS },
  },
  generateWorkoutPlan: {
    kind: 'function',
    users: {
      'components/modals/GenerateWorkoutWithAiModal.tsx': {
        review: 'WorkoutPlanDraftReview',
        screen: 'components/modals/GenerateWorkoutWithAiModal.tsx',
      },
      'hooks/chatIntentionRunners.ts': COACH_PLAN,
    },
  },
  readExternalFoodLog: {
    kind: 'function',
    users: { 'components/modals/ExternalFoodLogModal.tsx': EXTERNAL_FOOD },
  },
  parseWorkoutPlanText: {
    kind: 'function',
    users: {
      'components/modals/ExternalWorkoutPlanModal.tsx': {
        review: 'WorkoutPlanDraftReview',
        screen: 'components/modals/ExternalWorkoutPlanModal.tsx',
      },
    },
  },
};

const listSources = (dir: string): string[] =>
  readdirSync(join(ROOT, dir), { withFileTypes: true }).flatMap((entry) => {
    const path = relative(ROOT, join(ROOT, dir, entry.name))
      .split('\\')
      .join('/');
    if (entry.isDirectory()) {
      return listSources(path);
    }

    return /\.tsx?$/.test(path) && !NOT_APP_CODE.test(path) ? [path] : [];
  });

const read = (path: string) => readFileSync(join(ROOT, path), 'utf8');

const importedNames = (source: string): Set<string> =>
  new Set(
    [...source.matchAll(/^import\s+(?!type\b)[^;'"]*?\{([^}]*)\}\s*from/gm)].flatMap((match) =>
      match[1]
        .split(',')
        .map((specifier) => specifier.trim())
        .filter((specifier) => !specifier.startsWith('type '))
        .map((specifier) => specifier.split(/\s+as\s+/)[0])
    )
  );

const sources = SOURCE_DIRS.flatMap(listSources).map((path) => {
  const source = read(path);

  return { path, source, imports: importedNames(source) };
});

const usersOf = (name: string, kind: Guarded['kind']): string[] => {
  const declares = new RegExp(`\\bstatic\\s+(?:async\\s+)?${name}\\b`);
  const calls = new RegExp(`\\.${name}\\b`);

  return sources
    .filter(({ source, imports }) =>
      kind === 'function' ? imports.has(name) : calls.test(source) && !declares.test(source)
    )
    .map(({ path }) => path)
    .sort();
};

const reviewed = Object.entries(GUARDED).flatMap(([name, { users }]) =>
  Object.entries(users).flatMap(([file, use]) => ('review' in use ? [{ name, file, ...use }] : []))
);

const passedOn = Object.values(GUARDED).flatMap(({ users }) =>
  Object.values(users).flatMap((use) => ('through' in use ? [use.through] : []))
);

describe('AI estimates, imports and plans go through a shared review', () => {
  it.each(Object.entries(GUARDED))(
    '%s is used only by the listed files; a new one opens the shared review (docs/DESIGN.md, One flow per goal)',
    (name, { kind, users }) => {
      expect(usersOf(name, kind)).toEqual(Object.keys(users).sort());
    }
  );

  it.each(reviewed)('$file ($name) is reviewed in $review', ({ review, screen }) => {
    expect(read(screen)).toMatch(new RegExp(`<${review}[\\s/>]`));
  });

  it('passes a save on only to another guarded one', () => {
    expect(passedOn.filter((name) => !(name in GUARDED))).toEqual([]);
  });
});
