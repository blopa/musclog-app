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
  'components/modals/CreateMealModal.tsx',
  'components/modals/GenericEditModal.tsx',
  'components/modals/EditPastWorkoutDataModal.tsx',
];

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

  it('keeps a nested form closing through its closer', () => {
    for (const path of [
      'components/modals/CreateCustomFoodModal.tsx',
      'components/modals/CreateMealModal.tsx',
    ]) {
      expect(source(path)).toContain('onDiscard: nested.closeAfterNested');
    }
  });
});
