import { readFileSync } from 'fs';
import { join } from 'path';

const ROOT = join(__dirname, '..', '..');

function source(relativePath: string): string {
  return readFileSync(join(ROOT, relativePath), 'utf8').replace(/\s+/g, ' ');
}

const SCREENS = ['app/app/(tabs)/index.tsx', 'app/app/(tabs)/nutrition/food.tsx'];

describe('Add food sheet wiring', () => {
  it.each(SCREENS)('%s builds the sheet from one hook and renders its modals', (path) => {
    const text = source(path);

    expect(text).toMatch(/useAddFoodSheet\(\w+\)/);
    expect(text).toContain('{...addFoodSheet.rows}');
    expect(text).toContain('<AddFoodSheetModals');
  });

  it.each(SCREENS)('%s does not wire the follow-up rows by hand', (path) => {
    const text = source(path);

    expect(text).not.toMatch(/onQuickTrackMealPress=/);
    expect(text).not.toMatch(/onTrackWithExternalAiPress=/);
    expect(text).not.toMatch(/onTrackFromSavedPress=/);
    expect(text).not.toMatch(/hasSavedMeals=/);
  });

  it('only the diary locks the meal, and only when a meal section started the add', () => {
    expect(source('app/app/(tabs)/nutrition/food.tsx')).toContain(
      'lockMealType={addFoodModalPreselectedMealType !== null}'
    );
    expect(source('app/app/(tabs)/index.tsx')).not.toContain('lockMealType');
    expect(source('components/modals/SmartCameraModal.tsx')).not.toContain('lockMealType');
  });

  it('AddFoodSheetModals owns the follow-up modals', () => {
    const text = source('components/nutrition/AddFoodSheetModals.tsx');

    expect(text).toContain('<ExternalFoodLogModal');
    expect(text).toContain('<CreateMealModal');
    expect(text).toContain('<SavedForLaterModal');
    expect(text).toContain('<FoodMealTrackingDetailsModal');
  });

  it('AddFoodSheetModals hands an incoming food link to the external log', () => {
    const text = source('components/nutrition/AddFoodSheetModals.tsx');

    expect(text).toMatch(/<ExternalFoodLogModal.{0,300}incoming=\{incomingFoodLog\}/);
  });
});
