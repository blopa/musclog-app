import { readFileSync } from 'fs';
import { join } from 'path';

const ROOT = join(__dirname, '..', '..');
const read = (path: string) => readFileSync(join(ROOT, path), 'utf8').replace(/\s+/g, ' ');

const AI_MEAL_REVIEW_SURFACES = [
  'components/modals/SmartCameraModal.tsx',
  'components/modals/CoachModal.tsx',
  'components/modals/VoiceCommandModal.tsx',
  'components/modals/ExternalFoodLogModal.tsx',
] as const;

const LOGGING_SCREENS = [
  'components/modals/MealReviewBody.tsx',
  'components/modals/FoodMealTrackingDetailsModal.tsx',
] as const;

const SHARED_FIELD_ORDER = ['{amount}', '<MealTypeChipRow', '<DatePickerInput', '<TimePickerInput'];

describe('AI food reviews share one logging screen', () => {
  it.each(AI_MEAL_REVIEW_SURFACES)('%s reviews an AI meal estimate in LogMealModal', (file) => {
    const source = read(file);

    expect(source).toContain('<LogMealModal');
    expect(source).not.toContain('<IngredientReviewList');
  });

  it.each(['components/modals/LogMealModal.tsx', 'components/modals/EditMealModal.tsx'])(
    '%s draws the one shared review body',
    (file) => {
      expect(read(file)).toContain('<MealReviewBody');
      expect(read(file)).toContain('useMealReview({');
    }
  );

  it('a day of meals is reviewed meal by meal in EditMealModal', () => {
    expect(read('components/modals/ExternalFoodLogModal.tsx')).toContain('<FoodDayReviewModal');

    const source = read('components/modals/FoodDayReviewModal.tsx');

    expect(source).toContain('<EditMealModal');
    expect(source).not.toContain('<IngredientReviewList');
  });

  it.each(LOGGING_SCREENS)(
    '%s lays out the AI notice before the shared DiaryLogFields block and uses FoodAmountInput',
    (file) => {
      const source = read(file);
      expect(source).toContain('<FoodAmountInput');
      const order = ['<AiOutputNotice', '<DiaryLogFields'].map((marker) => source.indexOf(marker));

      expect(order.every((index) => index >= 0)).toBe(true);
      expect([...order].sort((a, b) => a - b)).toEqual(order);
    }
  );

  it('DiaryLogFields renders amount, meal type, date and time in canonical order', () => {
    const source = read('components/nutrition/DiaryLogFields.tsx');
    const order = SHARED_FIELD_ORDER.map((marker) => source.indexOf(marker));

    expect(order.every((index) => index >= 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
  });
});
