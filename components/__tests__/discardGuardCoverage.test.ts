import { readFileSync } from 'fs';
import { join } from 'path';

const ROOT = join(__dirname, '..', '..');

function source(relativePath: string): string {
  return readFileSync(join(ROOT, relativePath), 'utf8').replace(/\s+/g, ' ');
}

const GUARDED_FORMS = [
  'components/modals/CreateWorkoutModal.tsx',
  'components/modals/CreateExerciseModal.tsx',
  'components/modals/CreateCustomFoodModal.tsx',
  'components/modals/EditFoodModal.tsx',
  'components/modals/CreateMealModal.tsx',
  'components/modals/GenericEditModal.tsx',
  'components/modals/EditPastWorkoutDataModal.tsx',
  'components/modals/CreateEditPlanModal.tsx',
  'components/modals/RetrospectiveNutritionModal.tsx',
  'components/modals/EditPersonalInfoModal.tsx',
  'components/modals/EditFitnessDetailsModal.tsx',
  'components/modals/AddUserMetricEntryModal.tsx',
  'components/modals/ExternalMealPlanModal.tsx',
  'components/modals/ExternalWorkoutPlanModal.tsx',
  'components/modals/WorkoutPlanReviewModal.tsx',
  'components/modals/GenerateWorkoutWithAiModal.tsx',
  'components/modals/MealPlanReviewModal.tsx',
  'components/modals/ImportWorkoutsModal.tsx',
  'components/modals/FoodDayReviewModal.tsx',
  'components/modals/EditMealModal.tsx',
  'components/planReview/PlanReviewAddModal.tsx',
];

const GUARDED_FULL_SCREEN_SHEETS = ['components/freshStart/FreshStartSheet.tsx'];

const GUARDED_SHEETS = [
  'components/modals/CustomCoachPersonaModal.tsx',
  'components/modals/AiCustomPromptEditModal.tsx',
];

const DRAFTED_FORMS = [
  'components/modals/CreateCustomFoodModal.tsx',
  'components/modals/CreateExerciseModal.tsx',
  'components/modals/CreateMealModal.tsx',
  'components/modals/CreateWorkoutModal.tsx',
];

describe('create forms that keep a draft instead of asking', () => {
  it.each(DRAFTED_FORMS)('%s autosaves and offers to start over', (path) => {
    const text = source(path);

    expect(text).toContain('useFormDraft(');
    expect(text).toContain('<DraftRestoredNotice onStartOver={');
    expect(text).toContain('draft.complete();');
  });
});

describe('forms that ask before discarding typed work', () => {
  it.each(GUARDED_FORMS)('%s uses the shared discard guard', (path) => {
    const text = source(path);

    expect(text).toContain('useDiscardGuard(');
    expect(text).toContain('<DiscardChangesModal {...');
    expect(text).toContain('.requestClose');
  });

  it.each(GUARDED_FORMS)('%s sends the modal close through the guard', (path) => {
    expect(source(path)).toMatch(/<FullScreenModal[^>]*onClose=\{\w+\.requestClose\}/);
  });

  it.each(GUARDED_SHEETS)('%s sends the sheet close through the guard', (path) => {
    const text = source(path);

    expect(text).toMatch(/<BottomPopUp[^>]*onClose=\{\w+\.requestClose\}/);
    expect(text).toMatch(/<DiscardChangesModal \{\.\.\.\w+\.confirmationProps\} \/>/);
  });

  it.each(GUARDED_FULL_SCREEN_SHEETS)(
    '%s sends the full-screen close through the guard',
    (path) => {
      const text = source(path);

      expect(text).toMatch(/<FullScreenModal[^>]*onClose=\{\w+\.requestClose\}/);
      expect(text).toMatch(/<DiscardChangesModal \{\.\.\.\w+\.confirmationProps\} \/>/);
    }
  );

  it('keeps a nested form closing through its closer', () => {
    expect(source('components/modals/CreateMealModal.tsx')).toContain(
      'onDiscard: nested.closeAfterNested'
    );
  });

  it('keeps the edit food discard closing through the closer after removing its new photo', () => {
    const text = source('components/modals/EditFoodModal.tsx');

    expect(text).toMatch(/onDiscard: \(\) => \{[^}]*\}\s*nested\.closeAfterNested\(\);/);
  });
});
