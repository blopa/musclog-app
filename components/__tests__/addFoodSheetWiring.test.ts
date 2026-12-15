import { readFileSync } from 'fs';
import { join } from 'path';

const ROOT = join(__dirname, '..', '..');

function source(relativePath: string): string {
  return readFileSync(join(ROOT, relativePath), 'utf8').replace(/\s+/g, ' ');
}

const SCREENS = ['components/home/useHomeShell.tsx', 'app/app/(tabs)/nutrition/food.tsx'];

describe('Add food sheet wiring', () => {
  it.each(SCREENS)('%s builds the sheet from one hook and renders its modals', (path) => {
    const text = source(path);

    expect(text).toMatch(/useAddFoodSheet\(\w+, \w+\)/);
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

  it.each(SCREENS)('%s returns to the sheet from a method closed unfinished', (path) => {
    const text = source(path);

    expect(text).toContain('onSearchFoodPress={addFoodSheet.withReturn(');
    expect(text).toContain('onCreateCustomFoodPress={addFoodSheet.withReturn(');
    expect(text).toContain('onTrackCustomMealPress={addFoodSheet.withReturn(');
    expect(text.split('addFoodSheet.returnToSheet()').length - 1).toBe(2);
    expect(text).toContain('onSave={addFoodSheet.stayClosed}');
    expect(text).toMatch(
      /onFoodTracked=\{(addFoodSheet\.stayClosed|\(\) => \{ addFoodSheet\.stayClosed\(\);)/
    );
  });

  it.each(SCREENS)('%s lets the camera rows end the chain instead of returning', (path) => {
    const text = source(path);

    expect(text).not.toMatch(/onScanBarcodePress=\{addFoodSheet\.withReturn/);
    expect(text).not.toMatch(/onAiCameraPress=\{addFoodSheet\.withReturn/);
    expect(text).toMatch(
      /addFoodSheet\.stayClosed\(\); (screenModals\.foodSearch\.close\(\)|setIsFoodSearchVisible\(false\)); (openDiaryCamera|openCamera)\(/
    );
  });

  it('AddFoodSheetModals ends the chain once something was logged', () => {
    const text = source('components/nutrition/AddFoodSheetModals.tsx');

    expect(text).toContain('sheet.completePanel()');
    expect(text).toContain('sheet.stayClosed()');
    expect(text).toContain('onClose={sheet.closePanel}');
  });

  it('the diary keeps the chip of a reopened sheet without locking it', () => {
    const text = source('app/app/(tabs)/nutrition/food.tsx');

    expect(text).toContain(
      'preselectedMealType={addFoodModalPreselectedMealType ?? addFoodModalRestoredMealType}'
    );
    expect(text).toContain('useAddFoodSheet(isAddFoodModalVisible, reopenAddFoodModal)');
  });

  it('only the diary locks the meal, and only when a meal section started the add', () => {
    expect(source('app/app/(tabs)/nutrition/food.tsx')).toContain(
      'lockMealType={addFoodModalPreselectedMealType !== null}'
    );
    expect(source('components/home/useHomeShell.tsx')).not.toContain('lockMealType');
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
